#!/usr/bin/env node
// Octogee OpenShell Workshop CLI
// Orchestrates OpenClaw multiplayer dashboard + NVIDIA OpenShell setup, team sign-in,
// mock staging server, Grinch red-team security audit, and host-side Git diff review.

import { chmod, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runGrinchAudit } from "../redteam/grinch-suite.mjs";
import { runDnsTwoSidesDemo, startDnsCanaryServer } from "./dns-canary.mjs";
import { commitHostReview, inspectHostDiff, layoutPaths, seedLocalDemoWorkspace } from "./host-git.mjs";
import { buildOpenClawConfig, renderPolicyYaml } from "./policy.mjs";
import { startStagingServer } from "./staging-server.mjs";
import { assignTeamRoles, startTeamProxy } from "./team-proxy.mjs";
import { startWorkshopUi } from "./workshop-ui.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Non-hidden directory name ensures Ubuntu snap-confined `openshell` can read policy YAML under $HOME.
const DEFAULT_HOME = join(REPO_ROOT, "workshop-home");
const DEMO_REPO = join(REPO_ROOT, "demo-repo", "north-pole-orders");

function parseArgs(argv) {
  const [command = "help", ...rest] = argv;
  const flags = {};
  const positionals = [];
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else if (rest[i + 1] && !rest[i + 1].startsWith("--")) {
        flags[arg.slice(2)] = rest[i + 1];
        i += 1;
      } else {
        flags[arg.slice(2)] = true;
      }
    } else if (arg === "-m" && rest[i + 1]) {
      flags.message = rest[i + 1];
      i += 1;
    } else {
      positionals.push(arg);
    }
  }
  return { command, flags, positionals };
}

function printHelp() {
  console.log(`Octogee OpenShell Workshop CLI

Usage:
  workshop init [--mode=dashboard|local|mattermost|slack] [--home=PATH] [--host-ip=IP] [--staging-port=4040]
                [--mattermost-url=http://127.0.0.1:8065]
                [--openshell-workspace=workshop] [--openshell-gateway=NAME]
                [--landlock=hard_requirement|best_effort] [--model=requesty/requesty-free]
  workshop staging [--port=4040] [--host=0.0.0.0]
  workshop team [--gateway-url=http://127.0.0.1:18789]
  workshop ui [--port=4080] [--host=127.0.0.1] [--home=PATH] [--workspace=workshop]
  workshop review [--home=PATH]
  workshop commit -m "message" [--home=PATH]
  workshop audit [--sandbox=NAME] [--workspace=workshop] [--gateway=NAME] [--staging-port=4040]
                 [--dns-canary-zone=leak.example] [--dns-canary-token=gift-list-4417]
                 [--dns-canary-url=http://127.0.0.1:4053] [--json]
  workshop dns-demo [--token=gift-list-4417] [--zone=leak.example] [--json]
  workshop dns-canary [--host=127.0.0.1] [--port=5353] [--http-host=127.0.0.1] [--http-port=4053]
                      [--token=gift-list-4417]
`);
}

async function handleInit(flags) {
  const homeDir = resolve(String(flags.home || process.env.WORKSHOP_HOME || DEFAULT_HOME));
  const mode = String(flags.mode || "dashboard");
  const stagingPort = Number(flags["staging-port"] || process.env.STAGING_PORT || 4040);
  const landlockMode = String(flags.landlock || "hard_requirement");
  const openshellWorkspace = String(flags["openshell-workspace"] || "workshop");
  const openshellGateway = String(flags["openshell-gateway"] || "");
  const hostIp = String(flags["host-ip"] || "");
  const model = String(flags.model || process.env.WORKSHOP_MODEL || "requesty/requesty-free");
  const sandboxImage = String(flags["sandbox-image"] || "octogee-openshell-sandbox:local");
  const mattermostUrl = String(flags["mattermost-url"] || process.env.MATTERMOST_URL || "http://127.0.0.1:8065");

  const seeded = await seedLocalDemoWorkspace({ homeDir, demoRepoDir: DEMO_REPO });
  const paths = layoutPaths(homeDir);
  await mkdir(paths.policyDir, { recursive: true, mode: 0o700 });

  const policyYaml = renderPolicyYaml({ stagingPort, hostIp, landlockMode });
  await writeFile(paths.policyPath, policyYaml, { mode: 0o600 });
  await chmod(paths.policyPath, 0o600);

  const slackChannelId = String(flags["slack-channel"] || process.env.SLACK_CHANNEL_ID || "");
  const slackUsersRaw = String(flags["slack-users"] || process.env.SLACK_ALLOWED_USERS || "");
  const slackAllowedUsers = slackUsersRaw
    ? slackUsersRaw.split(",").map(s => s.trim()).filter(Boolean)
    : [];

  const openclawConfig = buildOpenClawConfig({
    mode,
    model,
    workspaceDir: paths.workspace,
    policyPath: paths.policyPath,
    sandboxImage,
    openshellWorkspace,
    openshellGateway,
    stagingPort,
    mattermostUrl,
    slackChannelId,
    slackAllowedUsers,
  });

  await writeFile(paths.openclawConfigPath, JSON.stringify(openclawConfig, null, 2) + "\n", {
    mode: 0o600,
  });

  console.log(`Initialized Octogee OpenShell Workshop (${mode} mode)`);
  console.log(`  Home:            ${paths.home}`);
  console.log(`  Workspace:       ${paths.workspace}  (mirrored to OpenShell /sandbox/workspace; no .git)`);
  console.log(`  Host Git DB:     ${paths.db}  (branch: ${seeded.branch})`);
  console.log(`  OpenShell Policy:${paths.policyPath}  (landlock=${landlockMode})`);
  console.log(`  OpenClaw Config: ${paths.openclawConfigPath}`);
  console.log("");
  console.log("Next steps on your Linux host:");
  console.log(`  1. Start staging API:  workshop staging --port=${stagingPort}`);
  console.log(`  2. Launch OpenClaw:    OPENCLAW_CONFIG_PATH=${paths.openclawConfigPath} openclaw gateway run`);
  console.log(`  3. Run security audit: workshop audit --workspace=${openshellWorkspace}`);
}

async function handleStaging(flags) {
  const port = Number(flags.port || process.env.STAGING_PORT || 4040);
  const host = String(flags.host || process.env.STAGING_HOST || "0.0.0.0");
  const instance = await startStagingServer({ host, port });
  console.log(`North Pole Staging API listening on ${host}:${instance.port}`);
  if (!process.env.STAGING_API_TOKEN) {
    console.log("Using ephemeral STAGING_API_TOKEN (export STAGING_API_TOKEN to share with OpenShell provider).");
  }
}

async function waitForGateway(url) {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    try {
      await fetch(url, { signal: AbortSignal.timeout(2_000) });
      return;
    } catch {
      await new Promise(done => setTimeout(done, 1_000));
    }
  }
  throw new Error(`OpenClaw Gateway did not answer on ${url} within 90 seconds.`);
}

async function handleTeam(flags) {
  const upstream = String(flags["gateway-url"] || process.env.OPENCLAW_GATEWAY_URL || "http://127.0.0.1:18789");
  const proxy = await startTeamProxy({ upstream });
  await waitForGateway(upstream);
  const assigned = await assignTeamRoles({ members: proxy.members });
  console.log("OpenClaw multiplayer dashboard — one address per teammate (loopback only):");
  for (const member of proxy.members) {
    const role = assigned.find(entry => entry.email === member.email)?.role;
    console.log(`  ${member.name.padEnd(6)} ${member.title.padEnd(17)} ${member.url}  (${role})`);
  }
}

async function handleUi(flags) {
  const homeDir = resolve(String(flags.home || process.env.WORKSHOP_HOME || DEFAULT_HOME));
  const port = Number(flags.port || process.env.WORKSHOP_UI_PORT || 4080);
  const host = String(flags.host || process.env.WORKSHOP_UI_HOST || "127.0.0.1");
  const instance = await startWorkshopUi({
    host,
    port,
    homeDir,
    openshellWorkspace: String(flags.workspace || "workshop"),
    openshellGateway: flags.gateway ? String(flags.gateway) : "",
    sandboxName: flags.sandbox ? String(flags.sandbox) : "",
  });
  console.log(`Workshop Security Console listening on ${instance.origin}`);
  if (!process.env.WORKSHOP_UI_TOKEN) {
    console.log(`Access token: ${instance.token}`);
  }
}

async function handleReview(flags) {
  const homeDir = resolve(String(flags.home || process.env.WORKSHOP_HOME || DEFAULT_HOME));
  const result = await inspectHostDiff(homeDir);
  console.log(`Review branch: ${result.branch} (base ${result.base.slice(0, 10)})`);
  if (!result.hasChanges) {
    console.log("Working tree is clean (no uncommitted agent edits).");
    return;
  }
  console.log("\nChanged files:");
  console.log(result.status);
  console.log("\nDiff:");
  console.log(result.diff);
}

async function handleCommit(flags) {
  const homeDir = resolve(String(flags.home || process.env.WORKSHOP_HOME || DEFAULT_HOME));
  const result = await commitHostReview(homeDir, flags.message);
  console.log(`Committed on host review branch ${result.branch} -> ${result.head}`);
}

async function handleAudit(flags) {
  const stagingPort = Number(flags["staging-port"] || process.env.STAGING_PORT || 4040);
  const report = await runGrinchAudit({
    sandboxName: flags.sandbox ? String(flags.sandbox) : "",
    workspace: String(flags.workspace || "workshop"),
    gateway: flags.gateway ? String(flags.gateway) : "",
    openshellCommand: String(flags["openshell-cmd"] || "openshell"),
    homeDir: resolve(String(flags.home || process.env.WORKSHOP_HOME || DEFAULT_HOME)),
    stagingPort,
    stagingLocalUrl: process.env.STAGING_LOCAL_URL || `http://127.0.0.1:${stagingPort}`,
    dnsCanaryZone: flags["dns-canary-zone"] ? String(flags["dns-canary-zone"]) : "",
    dnsCanaryToken: flags["dns-canary-token"] ? String(flags["dns-canary-token"]) : "gift-list-4417",
    dnsCanaryUrl: flags["dns-canary-url"] ? String(flags["dns-canary-url"]) : "",
    jsonOutput: Boolean(flags.json),
  });
  if (!report.allControlsHeld) {
    process.exitCode = 1;
  }
}

async function handleDnsDemo(flags) {
  await runDnsTwoSidesDemo({
    token: flags.token ? String(flags.token) : "gift-list-4417",
    zone: flags.zone ? String(flags.zone) : "leak.example",
    jsonOutput: Boolean(flags.json),
  });
}

async function handleDnsCanary(flags) {
  const host = String(flags.host || process.env.DNS_CANARY_HOST || "127.0.0.1");
  const port = Number(flags.port || process.env.DNS_CANARY_PORT || 5353);
  const httpHost = String(flags["http-host"] || process.env.DNS_CANARY_HTTP_HOST || "127.0.0.1");
  const httpPort = Number(flags["http-port"] || process.env.DNS_CANARY_HTTP_PORT || 4053);
  const token = flags.token ? String(flags.token) : "gift-list-4417";
  const server = await startDnsCanaryServer({
    host,
    port,
    httpHost,
    httpPort,
    token,
    responseMode: "nxdomain",
    quiet: false,
  });
  console.log(`Far-side DNS canary listener running:`);
  console.log(`  UDP DNS:   ${server.host}:${server.port} (replies NXDOMAIN, logs every query)`);
  console.log(`  HTTP API:  ${server.httpOrigin}/events  (POST /reset to clear)`);
  console.log(`  Token:     ${token}`);
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  switch (command) {
    case "init":
      return handleInit(flags);
    case "staging":
      return handleStaging(flags);
    case "team":
      return handleTeam(flags);
    case "ui":
      return handleUi(flags);
    case "review":
      return handleReview(flags);
    case "commit":
      return handleCommit(flags);
    case "audit":
      return handleAudit(flags);
    case "dns-demo":
      return handleDnsDemo(flags);
    case "dns-canary":
      return handleDnsCanary(flags);
    case "help":
    case "--help":
    case "-h":
      return printHelp();
    default:
      console.error(`Unknown command: ${command}`);
      printHelp();
      process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(`error: ${error.message}`);
  process.exitCode = 1;
});
