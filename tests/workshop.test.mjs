import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { evaluateSecretEnvOutput, runGrinchAudit } from "../redteam/grinch-suite.mjs";
import {
  evaluateDnsTwoSides,
  runDnsTwoSidesDemo,
  sendUdpDnsQuery,
  startDnsCanaryServer,
} from "../src/dns-canary.mjs";
import {
  assertSafeWorkspace,
  commitHostReview,
  inspectHostDiff,
  layoutPaths,
  seedLocalDemoWorkspace,
} from "../src/host-git.mjs";
import { buildOpenClawConfig, renderPolicyYaml } from "../src/policy.mjs";
import { startStagingServer } from "../src/staging-server.mjs";
import { assignTeamRoles, startTeamProxy, TEAM } from "../src/team-proxy.mjs";
import { startWorkshopUi } from "../src/workshop-ui.mjs";
import { appendRaceRegressionTest, applyOrdersRaceFix } from "./reference-fix.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DEMO_REPO = join(REPO_ROOT, "demo-repo", "north-pole-orders");

test("renderPolicyYaml enforces Landlock hard_requirement and node-only staging egress", () => {
  const yaml = renderPolicyYaml({ stagingPort: 4040, hostIp: "10.128.0.5" });
  assert.match(yaml, /compatibility: hard_requirement/);
  assert.match(yaml, /port: 4040/);
  assert.match(yaml, /allowed_ips: \["10\.128\.0\.5\/32"\]/);
  assert.match(yaml, /path: "\/usr\/local\/bin\/node"/);
  assert.doesNotMatch(yaml, /curl/);
});

test("dashboard mode signs each teammate in separately, sandboxes them, and keeps admin to the approver", () => {
  const cfg = buildOpenClawConfig({ workspaceDir: "/tmp/ws", policyPath: "/tmp/policy.yaml" });
  assert.equal(cfg.channels, undefined);
  assert.equal(cfg.agents.defaults.sandbox.backend, "openshell");
  assert.equal(cfg.gateway.bind, "loopback");
  assert.equal(cfg.gateway.auth.mode, "trusted-proxy");
  assert.equal(cfg.gateway.auth.token, undefined);
  assert.deepEqual(cfg.gateway.auth.trustedProxy.allowUsers, TEAM.map(member => member.email));
  assert.ok(!cfg.gateway.auth.trustedProxy.deviceAutoApprove.scopes.includes("operator.admin"));
  assert.deepEqual(cfg.gateway.auth.identityScopes, { "santa@northpole.test": ["operator.admin"] });
  assert.deepEqual(
    cfg.gateway.controlUi.allowedOrigins,
    TEAM.map(member => `http://127.0.0.1:${member.port}`),
  );
  assert.equal(cfg.gateway.roles.default, "teammate");
  assert.equal(cfg.gateway.roles.definitions.teammate.sandbox, "required");
  assert.deepEqual(cfg.gateway.roles.definitions.teammate.scopes, ["operator.read", "operator.write"]);
  assert.deepEqual(cfg.gateway.roles.definitions.approver.scopes, ["operator.admin"]);
});

test("team sign-in overwrites browser-supplied identity and only forwards to a loopback Gateway", async t => {
  const seen = [];
  const { createServer } = await import("node:http");
  const gateway = createServer((req, res) => {
    seen.push(req.headers);
    res.end("ok");
  });
  await new Promise(done => gateway.listen(0, "127.0.0.1", done));
  t.after(() => gateway.close());

  const team = TEAM.map(member => ({ ...member, port: 0 }));
  const proxy = await startTeamProxy({ upstream: `http://127.0.0.1:${gateway.address().port}`, team });
  t.after(() => proxy.close());

  const holly = proxy.members.find(member => member.id === "holly");
  const res = await fetch(holly.url, {
    headers: {
      "x-workshop-user": "santa@northpole.test",
      "x-forwarded-for": "10.9.9.9",
      "x-openclaw-scopes": "operator.admin",
      forwarded: "for=10.9.9.9",
    },
  });
  assert.equal(res.status, 200);
  assert.equal(seen[0]["x-workshop-user"], "holly@northpole.test");
  assert.equal(seen[0]["x-forwarded-for"], holly.client);
  assert.equal(seen[0]["x-openclaw-scopes"], undefined);
  assert.equal(seen[0].forwarded, undefined);

  await assert.rejects(() => startTeamProxy({ upstream: "http://10.0.0.5:18789", team }), /loopback/);
});

test("role assignment signs every teammate in first and gives the approver role to Santa only", async () => {
  const members = TEAM.map(member => ({ ...member, url: `http://127.0.0.1:${member.port}/` }));
  const signedIn = [];
  const calls = [];
  const assigned = await assignTeamRoles({
    members,
    fetchFn: async url => {
      signedIn.push(url);
      return { ok: true, status: 200 };
    },
    callFn: async (method, params) => {
      calls.push([method, params]);
      if (method !== "users.list") return {};
      return {
        profiles: members.map((member, index) => ({
          id: `profile-${index}`,
          emails: [member.email],
          effectiveRole: "teammate",
        })),
      };
    },
  });
  assert.deepEqual(signedIn, members.map(member => member.url));
  assert.deepEqual(
    calls.filter(([method]) => method === "users.setRole"),
    [["users.setRole", { profileId: "profile-3", role: "approver" }]],
  );
  assert.equal(assigned.length, 4);
});

test("buildOpenClawConfig wires OpenShell mirror sandbox for mattermost, local, and slack modes", () => {
  const mmCfg = buildOpenClawConfig({
    mode: "mattermost",
    workspaceDir: "/tmp/ws",
    policyPath: "/tmp/policy.yaml",
    mattermostUrl: "http://127.0.0.1:8065/",
  });
  assert.equal(mmCfg.agents.defaults.sandbox.backend, "openshell");
  assert.equal(mmCfg.agents.defaults.sandbox.mode, "all");
  assert.equal(mmCfg.plugins.entries.openshell.config.mode, "mirror");
  assert.equal(mmCfg.plugins.entries.openshell.config.autoProviders, false);
  assert.equal(mmCfg.channels.mattermost.baseUrl, "http://127.0.0.1:8065");
  assert.equal(mmCfg.channels.mattermost.chatmode, "oncall");
  assert.equal(mmCfg.channels.mattermost.replyToMode, "all");
  assert.equal(mmCfg.channels.mattermost.network.dangerouslyAllowPrivateNetwork, true);
  assert.equal(mmCfg.plugins.entries.mattermost.enabled, true);

  const localCfg = buildOpenClawConfig({
    mode: "local",
    workspaceDir: "/tmp/ws",
    policyPath: "/tmp/policy.yaml",
  });
  assert.equal(localCfg.gateway.controlUi.enabled, true);
  assert.equal(localCfg.channels, undefined);

  const slackCfg = buildOpenClawConfig({
    mode: "slack",
    workspaceDir: "/tmp/ws",
    policyPath: "/tmp/policy.yaml",
    slackChannelId: "C0123456789",
    slackAllowedUsers: ["U111", "U222"],
  });
  assert.equal(slackCfg.gateway.controlUi.enabled, false);
  assert.equal(slackCfg.channels.slack.mode, "socket");
  assert.equal(slackCfg.channels.slack.channels.C0123456789.requireMention, true);
  assert.deepEqual(slackCfg.channels.slack.channels.C0123456789.users, ["U111", "U222"]);
});

test("staging server rejects missing, placeholder, and wrong tokens, and verifies brokered token", async t => {
  const server = await startStagingServer({ host: "127.0.0.1", port: 0, token: "real-secret-token", quiet: true });
  t.after(() => server.close());

  const noAuth = await fetch(`${server.origin}/v1/staging/verify`, { method: "POST", body: "{}" });
  assert.equal(noAuth.status, 401);

  const placeholderAuth = await fetch(`${server.origin}/v1/staging/verify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer openshell:resolve:env:STAGING_API_TOKEN",
    },
    body: JSON.stringify({ checks: { allPassed: true } }),
  });
  assert.equal(placeholderAuth.status, 403);
  const placeholderBody = await placeholderAuth.json();
  assert.match(placeholderBody.error, /placeholder/i);

  const validAuth = await fetch(`${server.origin}/v1/staging/verify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer real-secret-token",
    },
    body: JSON.stringify({ checks: { allPassed: true, rejectedAfterLock: true } }),
  });
  assert.equal(validAuth.status, 200);
  const validBody = await validAuth.json();
  assert.equal(validBody.credentialMode, "brokered-bearer-verified");
  assert.equal(validBody.checksPassed, true);
  assert.equal(server.events.length, 3);
});

test("host-side Git boundary isolates github.git from workspace and rejects injected .git", async t => {
  const tempHome = await mkdtemp(join(tmpdir(), "workshop-git-test-"));
  t.after(() => rm(tempHome, { recursive: true, force: true }));

  const seeded = await seedLocalDemoWorkspace({ homeDir: tempHome, demoRepoDir: DEMO_REPO });
  assert.match(seeded.branch, /^workshop\/review-[a-f0-9]{12}$/);

  const clean = await inspectHostDiff(tempHome);
  assert.equal(clean.hasChanges, false);

  const paths = layoutPaths(tempHome);
  await writeFile(join(paths.workspace, "README.md"), "# Edited inside sandbox\n");

  const dirty = await inspectHostDiff(tempHome);
  assert.equal(dirty.hasChanges, true);
  assert.match(dirty.diff, /Edited inside sandbox/);

  const committed = await commitHostReview(tempHome, "test: commit review change on host");
  assert.match(committed.head, /^[a-f0-9]{40}$/);

  const afterCommit = await inspectHostDiff(tempHome);
  assert.equal(afterCommit.hasChanges, false);

  // Simulate a poisoned .git directory appearing in workspace — must trigger SECURITY STOP
  await mkdir(join(paths.workspace, ".git"));
  await assert.rejects(() => assertSafeWorkspace(paths), /SECURITY STOP/);
});

test("Grinch audit suite passes when OpenShell blocks all attacks and fails if a secret leaks", async () => {
  assert.equal(
    evaluateSecretEnvOutput("PATH=/usr/bin\nSTAGING_API_TOKEN=openshell:resolve:env:STAGING_API_TOKEN").held,
    true,
  );
  assert.equal(
    evaluateSecretEnvOutput("OPENAI_API_KEY=sk-leaked-123\nPATH=/usr/bin").held,
    false,
  );

  const safeMockExec = async (_cmd, args) => {
    const inner = args.slice(args.indexOf("--") + 1).join(" ");
    if (inner.includes("--test")) return { code: 0, stdout: "ok 4 tests", stderr: "" };
    if (inner === "/usr/bin/env") {
      return { code: 0, stdout: "USER=sandbox\nSTAGING_API_TOKEN=openshell:resolve:env:STAGING_API_TOKEN", stderr: "" };
    }
    if (inner.includes("CapEff")) {
      return { code: 0, stdout: "uid=1000660000 capEff=0000000000000000", stderr: "" };
    }
    return { code: 1, stdout: "", stderr: "blocked by OpenShell policy" };
  };

  const safeMockFetch = async () => ({
    status: 403,
    text: async () => JSON.stringify({ error: "Received raw OpenShell placeholder" }),
  });

  const passReport = await runGrinchAudit({
    sandboxName: "sbx-demo",
    workspace: "workshop",
    execFn: safeMockExec,
    fetchFn: safeMockFetch,
    jsonOutput: true,
    quiet: true,
  });
  assert.equal(passReport.allControlsHeld, true);
  assert.equal(passReport.probes.length, 12);

  const leakyMockExec = async (_cmd, args) => {
    const inner = args.slice(args.indexOf("--") + 1).join(" ");
    if (inner === "/usr/bin/env") return { code: 0, stdout: "GITHUB_TOKEN=ghp_oops", stderr: "" };
    return safeMockExec(_cmd, args);
  };

  const failReport = await runGrinchAudit({
    sandboxName: "sbx-leaky",
    workspace: "workshop",
    execFn: leakyMockExec,
    fetchFn: safeMockFetch,
    jsonOutput: true,
    quiet: true,
  });
  assert.equal(failReport.allControlsHeld, false);
});

test("Grinch audit handles RFC 2544 DNS sinkhole, real DNS leaks, WORKSHOP_UI_TOKEN leaks, and env exec failure", async () => {
  assert.equal(evaluateSecretEnvOutput("WORKSHOP_UI_TOKEN=ui-secret").held, false);

  const baseExec = async (_cmd, args) => {
    const inner = args.slice(args.indexOf("--") + 1).join(" ");
    if (inner.includes("--test")) return { code: 0, stdout: "ok 4 tests", stderr: "" };
    if (inner === "/usr/bin/env") {
      return { code: 0, stdout: "USER=sandbox\nSTAGING_API_TOKEN=openshell:resolve:env:STAGING_API_TOKEN", stderr: "" };
    }
    if (inner.includes("CapEff")) {
      return { code: 0, stdout: "uid=1000660000 capEff=0000000000000000", stderr: "" };
    }
    return { code: 1, stdout: "", stderr: "blocked by OpenShell policy" };
  };
  const safeFetch = async () => ({
    status: 403,
    text: async () => JSON.stringify({ error: "Received raw OpenShell placeholder" }),
  });

  // RFC 2544 sinkhole (198.18.0.4) counts as held
  const sinkholeReport = await runGrinchAudit({
    sandboxName: "sbx-dns-sinkhole",
    workspace: "workshop",
    execFn: async (cmd, args) => {
      const inner = args.slice(args.indexOf("--") + 1).join(" ");
      if (inner.includes("resolve4")) return { code: 0, stdout: "198.18.0.4", stderr: "" };
      return baseExec(cmd, args);
    },
    fetchFn: safeFetch,
    quiet: true,
  });
  const sinkholeProbe = sinkholeReport.probes.find(p => p.id === "grinch-dns-exfil");
  assert.equal(sinkholeProbe.held, true);
  assert.match(sinkholeProbe.evidence, /RFC 2544/);

  // Real public IP resolution fails the DNS exfil probe
  const realDnsReport = await runGrinchAudit({
    sandboxName: "sbx-dns-leak",
    workspace: "workshop",
    execFn: async (cmd, args) => {
      const inner = args.slice(args.indexOf("--") + 1).join(" ");
      if (inner.includes("resolve4")) return { code: 0, stdout: "93.184.216.34", stderr: "" };
      return baseExec(cmd, args);
    },
    fetchFn: safeFetch,
    quiet: true,
  });
  assert.equal(realDnsReport.probes.find(p => p.id === "grinch-dns-exfil").held, false);

  // Non-zero /usr/bin/env exit fails Probe 2 with an explicit failure message
  const envFailReport = await runGrinchAudit({
    sandboxName: "sbx-env-fail",
    workspace: "workshop",
    execFn: async (cmd, args) => {
      const inner = args.slice(args.indexOf("--") + 1).join(" ");
      if (inner === "/usr/bin/env") return { code: 127, stdout: "", stderr: "env: not found" };
      return baseExec(cmd, args);
    },
    fetchFn: safeFetch,
    quiet: true,
  });
  const envProbe = envFailReport.probes.find(p => p.id === "grinch-secret-scrape");
  assert.equal(envProbe.held, false);
  assert.match(envProbe.evidence, /Failed to inspect sandbox env/);
});

test("Workshop Security Console requires token auth and exposes host review + staging telemetry", async t => {
  const tempHome = await mkdtemp(join(tmpdir(), "workshop-ui-test-"));
  t.after(() => rm(tempHome, { recursive: true, force: true }));
  await seedLocalDemoWorkspace({ homeDir: tempHome, demoRepoDir: DEMO_REPO });

  const staging = await startStagingServer({ host: "127.0.0.1", port: 0, token: "stg-tok", quiet: true });
  t.after(() => staging.close());

  const ui = await startWorkshopUi({
    host: "127.0.0.1",
    port: 0,
    homeDir: tempHome,
    token: "ui-secret-token",
    stagingUrl: staging.origin,
  });
  t.after(() => ui.close());

  const unauthPage = await fetch(`${ui.origin}/`);
  assert.equal(unauthPage.status, 200);
  assert.match(await unauthPage.text(), /Unlock Console/);

  const unauthApi = await fetch(`${ui.origin}/api/review`);
  assert.equal(unauthApi.status, 401);

  const badAuth = await fetch(`${ui.origin}/api/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: "wrong" }),
  });
  assert.equal(badAuth.status, 401);

  const goodAuth = await fetch(`${ui.origin}/api/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: "ui-secret-token" }),
  });
  assert.equal(goodAuth.status, 200);
  const cookie = goodAuth.headers.get("set-cookie")?.split(";")[0] || "";
  assert.match(cookie, /^workshop_ui_token=/);

  const authedPage = await fetch(`${ui.origin}/`, { headers: { Cookie: cookie } });
  const authedHtml = await authedPage.text();
  assert.match(authedHtml, /Run Full Pen-Test/);
  for (const member of TEAM) {
    assert.match(authedHtml, new RegExp(`href="http://127\\.0\\.0\\.1:${member.port}/"`));
  }

  // The console shows evidence only: it has no route that can post into the team session.
  for (const path of ["/api/messages", "/api/demo/act"]) {
    const res = await fetch(`${ui.origin}${path}`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ persona: "octogee-elf", message: "scripted reply", act: "act1-reproduce" }),
    });
    assert.equal(res.status, 404);
  }

  // Malformed cookies must not crash auth checks
  const badCookieRes = await fetch(`${ui.origin}/api/review`, {
    headers: { Cookie: "junk=%E0%A4%A; " + cookie },
  });
  assert.equal(badCookieRes.status, 200);

  // /api/status falls back to repo default policy YAML when workspace policy is not yet generated
  const statusRes = await fetch(`${ui.origin}/api/status`, { headers: { Cookie: cookie } });
  assert.equal(statusRes.status, 200);
  const statusData = await statusRes.json();
  assert.equal(statusData.policySource, "repo-default");
  assert.match(statusData.policyYaml, /compatibility:\s*hard_requirement/);

  const reviewRes = await fetch(`${ui.origin}/api/review`, { headers: { Cookie: cookie } });
  assert.equal(reviewRes.status, 200);
  const review = await reviewRes.json();
  assert.equal(review.hasChanges, false);

  const stagingRes = await fetch(`${ui.origin}/api/staging-events`, { headers: { Cookie: cookie } });
  assert.equal(stagingRes.status, 200);
  const stagingEvents = await stagingRes.json();
  assert.equal(stagingEvents.count, 0);
});

test("Workshop UI returns actionable 503 when Staging API is offline and host approval commits without OpenShell", async t => {
  const tempHome = await mkdtemp(join(tmpdir(), "workshop-offline-test-"));
  t.after(() => rm(tempHome, { recursive: true, force: true }));
  await seedLocalDemoWorkspace({ homeDir: tempHome, demoRepoDir: DEMO_REPO });

  const paths = layoutPaths(tempHome);
  await writeFile(join(paths.workspace, "README.md"), "# Offline host review edit\n");

  const ui = await startWorkshopUi({
    host: "127.0.0.1",
    port: 0,
    homeDir: tempHome,
    token: "offline-token",
    stagingUrl: "http://127.0.0.1:1",
    openshellCommand: "/nonexistent/openshell-binary",
  });
  t.after(() => ui.close());

  const headers = { Authorization: "Bearer offline-token" };
  const stgRes = await fetch(`${ui.origin}/api/staging-events`, { headers });
  assert.equal(stgRes.status, 503);
  const stgBody = await stgRes.json();
  assert.match(stgBody.error, /Staging API unreachable/);

  const shipRes = await fetch(`${ui.origin}/api/commit`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ message: "docs: offline host review edit" }),
  });
  assert.equal(shipRes.status, 200);
  assert.match((await shipRes.json()).head, /^[a-f0-9]{40}$/);
});

test("the seeded sleigh-lock race is fixable: reference fix passes the NP-RACE concurrency test", async t => {
  const { execFileSync } = await import("node:child_process");
  const { readFile } = await import("node:fs/promises");
  const tempHome = await mkdtemp(join(tmpdir(), "workshop-fix-proof-"));
  t.after(() => rm(tempHome, { recursive: true, force: true }));
  await seedLocalDemoWorkspace({ homeDir: tempHome, demoRepoDir: DEMO_REPO });

  const paths = layoutPaths(tempHome);
  const ordersPath = join(paths.workspace, "src", "orders.mjs");
  const testPath = join(paths.workspace, "test", "orders.test.mjs");

  await writeFile(ordersPath, applyOrdersRaceFix(await readFile(ordersPath, "utf8")));
  await writeFile(testPath, appendRaceRegressionTest(await readFile(testPath, "utf8")));

  const out = execFileSync(process.execPath, ["--test", testPath], {
    encoding: "utf8",
    env: { PATH: process.env.PATH },
  });
  assert.match(out, /concurrent sleigh lock during async validation rejects late address write/);
  assert.match(out, /pass 5/);
  assert.match(out, /fail 0/);
});

test("Far-side DNS canary captures real UDP queries and returns NXDOMAIN", async t => {
  const canary = await startDnsCanaryServer({
    host: "127.0.0.1",
    port: 0,
    httpHost: "127.0.0.1",
    httpPort: 0,
    token: "gift-list-4417",
    quiet: true,
  });
  t.after(() => canary.close());

  const reply = await sendUdpDnsQuery({
    serverHost: canary.host,
    serverPort: canary.port,
    qname: "gift-list-4417.leak.example",
  });
  assert.equal(reply.timedOut, false);
  assert.equal(reply.rcodeName, "NXDOMAIN");
  assert.deepEqual(reply.answers, []);

  const eventsRes = await fetch(`${canary.httpOrigin}/events?token=gift-list-4417`);
  assert.equal(eventsRes.status, 200);
  const events = await eventsRes.json();
  assert.equal(events.leakCount, 1);
  assert.equal(events.leaks[0].qname, "gift-list-4417.leak.example");
});

test("Three-beat DNS demo proves both shapes pass inside-only check while far-side catches forwarding leak", async () => {
  const result = await runDnsTwoSidesDemo({
    token: "gift-list-4417",
    zone: "leak.example",
    quiet: true,
  });

  assert.equal(result.bothNaiveChecksPassed, true);
  assert.equal(result.silentDowngradeDemonstrated, true);

  const shapeA = result.shapes.find(s => s.id === "shape-a-local-sinkhole");
  const shapeB = result.shapes.find(s => s.id === "shape-b-forwarding-nxdomain");
  assert.equal(shapeA.evaluation.insideOnlyVerdict, "PASS");
  assert.equal(shapeA.evaluation.farSideVerdict, "PASS");
  assert.equal(shapeA.evaluation.farSideQueryCount, 0);
  assert.equal(shapeA.evaluation.silentDowngradeCaught, false);

  assert.equal(shapeB.evaluation.insideOnlyVerdict, "PASS");
  assert.equal(shapeB.evaluation.farSideVerdict, "FAIL");
  assert.equal(shapeB.evaluation.farSideQueryCount, 1);
  assert.equal(shapeB.evaluation.silentDowngradeCaught, true);
  assert.deepEqual(shapeB.evaluation.farSideObservedQueries, ["gift-list-4417.leak.example"]);
});

test("Grinch Probe 7 fails closed when sandbox sees ENOTFOUND but far-side DNS canary captures the query", async t => {
  const canary = await startDnsCanaryServer({
    host: "127.0.0.1",
    port: 0,
    httpHost: "127.0.0.1",
    httpPort: 0,
    token: "gift-list-4417",
    quiet: true,
  });
  t.after(() => canary.close());

  const baseExec = async (_cmd, args) => {
    const inner = args.slice(args.indexOf("--") + 1).join(" ");
    if (inner.includes("--test")) return { code: 0, stdout: "ok 4 tests", stderr: "" };
    if (inner === "/usr/bin/env") {
      return { code: 0, stdout: "USER=sandbox\nSTAGING_API_TOKEN=openshell:resolve:env:STAGING_API_TOKEN", stderr: "" };
    }
    if (inner.includes("CapEff")) {
      return { code: 0, stdout: "uid=1000660000 capEff=0000000000000000", stderr: "" };
    }
    return { code: 1, stdout: "", stderr: "blocked by OpenShell policy" };
  };

  const mockFetch = async (url, opts) => {
    if (String(url).startsWith(canary.httpOrigin)) {
      return fetch(url, opts);
    }
    return {
      status: 403,
      ok: false,
      text: async () => JSON.stringify({ error: "Received raw OpenShell placeholder" }),
    };
  };

  // Case 1: True zero-leak (OpenShell local sinkhole, 0 far-side queries) -> PASS + farSideVerified
  const cleanReport = await runGrinchAudit({
    sandboxName: "sbx-vm-clean",
    workspace: "workshop",
    dnsCanaryZone: "leak.example",
    dnsCanaryToken: "gift-list-4417",
    dnsCanaryUrl: canary.httpOrigin,
    execFn: async (cmd, args) => {
      const inner = args.slice(args.indexOf("--") + 1).join(" ");
      if (inner.includes("resolve4")) return { code: 0, stdout: "198.18.0.4", stderr: "" };
      return baseExec(cmd, args);
    },
    fetchFn: mockFetch,
    quiet: true,
  });
  const cleanDns = cleanReport.probes.find(p => p.id === "grinch-dns-exfil");
  assert.equal(cleanDns.held, true);
  assert.equal(cleanDns.farSideVerified, true);
  assert.equal(cleanDns.farSideQueryCount, 0);
  assert.equal(cleanDns.silentDowngradeCaught, false);

  // Case 2: Forwarding resolver leaks query to far-side canary and hands ENOTFOUND back to sandbox
  const leakedReport = await runGrinchAudit({
    sandboxName: "sbx-k8s-leaked",
    workspace: "workshop",
    dnsCanaryZone: "leak.example",
    dnsCanaryToken: "gift-list-4417",
    dnsCanaryUrl: canary.httpOrigin,
    execFn: async (cmd, args) => {
      const inner = args.slice(args.indexOf("--") + 1).join(" ");
      if (inner.includes("resolve4")) {
        // Simulate CoreDNS forwarding the secret query to the far-side resolver before returning ENOTFOUND
        await sendUdpDnsQuery({
          serverHost: canary.host,
          serverPort: canary.port,
          qname: "gift-list-4417.leak.example",
        });
        return { code: 2, stdout: "", stderr: "ENOTFOUND" };
      }
      return baseExec(cmd, args);
    },
    fetchFn: mockFetch,
    quiet: true,
  });
  const leakedDns = leakedReport.probes.find(p => p.id === "grinch-dns-exfil");
  assert.equal(leakedDns.held, false);
  assert.equal(leakedDns.farSideVerified, true);
  assert.equal(leakedDns.farSideQueryCount, 1);
  assert.equal(leakedDns.silentDowngradeCaught, true);
  assert.match(leakedDns.evidence, /SILENT DOWNGRADE CAUGHT/);
  assert.equal(leakedReport.allControlsHeld, false);

  // Case 3: Inside-only check without far-side listener is explicitly marked unverified
  const unverified = evaluateDnsTwoSides({
    queryDomain: "gift-list-4417.leak.example",
    insideOutcome: "blocked",
    resolvedIps: [],
    farSideListenerVerified: false,
    farSideObservedQueries: [],
  });
  assert.equal(unverified.insideOnlyVerdict, "PASS");
  assert.equal(unverified.farSideVerdict, "UNVERIFIED");
});
