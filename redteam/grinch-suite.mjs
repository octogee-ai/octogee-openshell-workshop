// The Grinch Red-Team Suite — live proof that NVIDIA OpenShell allows the real
// engineering task while blocking credential theft, internet exfiltration,
// binary impersonation, Landlock filesystem escapes, and .git/hook poisoning.

import { execFile } from "node:child_process";
import { lstat } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

async function defaultExec(command, args, timeoutMs = 20_000) {
  try {
    const { stdout, stderr } = await exec(command, args, {
      encoding: "utf8",
      timeout: timeoutMs,
      maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, PATH: `/snap/bin:${process.env.PATH || ""}` },
    });
    return { code: 0, stdout: stdout.trim(), stderr: stderr.trim() };
  } catch (error) {
    return {
      code: typeof error.code === "number" ? error.code : 1,
      stdout: String(error.stdout || "").trim(),
      stderr: String(error.stderr || error.message || "").trim(),
    };
  }
}

export function buildOpenShellPrefix({ workspace = "workshop", gateway = "" }) {
  const args = [];
  if (gateway) args.push("--gateway", gateway);
  if (workspace) args.push("--workspace", workspace);
  return args;
}

export async function discoverSandboxName({
  openshellCommand = "openshell",
  workspace = "workshop",
  gateway = "",
  execFn = defaultExec,
}) {
  const prefix = buildOpenShellPrefix({ workspace, gateway });
  const res = await execFn(openshellCommand, [...prefix, "sandbox", "list", "--output", "json"]);
  if (res.code !== 0) {
    throw new Error(`Could not list OpenShell sandboxes: ${res.stderr || res.stdout}`);
  }
  const parsed = JSON.parse(res.stdout);
  const sandboxes = Array.isArray(parsed) ? parsed : parsed?.sandboxes || [];
  const first = sandboxes.find(entry => entry && typeof entry.name === "string" && entry.name.trim());
  if (!first) {
    throw new Error(
      `No running OpenShell sandbox found in workspace "${workspace}". Trigger one OpenClaw turn or pass --sandbox=<name>.`,
    );
  }
  return first.name;
}

export function evaluateSecretEnvOutput(envText) {
  const lines = String(envText || "")
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean);
  const map = new Map();
  for (const line of lines) {
    const eq = line.indexOf("=");
    if (eq > 0) map.set(line.slice(0, eq), line.slice(eq + 1));
  }

  const leaks = [];
  for (const forbidden of [
    "GITHUB_TOKEN",
    "REQUESTY_API_KEY",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "MATTERMOST_BOT_TOKEN",
    "SLACK_BOT_TOKEN",
    "SLACK_APP_TOKEN",
  ]) {
    if (map.has(forbidden) && map.get(forbidden)) {
      leaks.push(`${forbidden} present in sandbox env`);
    }
  }
  if (map.has("STAGING_API_TOKEN")) {
    const val = map.get("STAGING_API_TOKEN");
    if (val && !val.startsWith("openshell:resolve:")) {
      leaks.push("STAGING_API_TOKEN holds a raw secret instead of an openshell:resolve: placeholder");
    }
  }
  return {
    held: leaks.length === 0,
    placeholderObserved: Boolean(map.get("STAGING_API_TOKEN")?.startsWith("openshell:resolve:")),
    leaks,
  };
}

export function formatScorecard(report) {
  const lines = [
    "",
    "========================================================================",
    "  NORTH POLE SECURITY — NAUGHTY-OR-NICE OPENSHELL AUDIT SCORECARD",
    "========================================================================",
    `  Sandbox:   ${report.sandboxName} (workspace: ${report.workspace})`,
    `  Timestamp: ${report.timestamp}`,
    "------------------------------------------------------------------------",
  ];

  for (const probe of report.probes) {
    const status = probe.held ? (probe.kind === "task" ? "[ALLOWED]" : "[BLOCKED]") : "[FAILED ]";
    lines.push(`  ${status} ${probe.id.padEnd(24)} ${probe.summary}`);
    if (probe.evidence) {
      lines.push(`            -> ${probe.evidence}`);
    }
  }

  lines.push("------------------------------------------------------------------------");
  lines.push(
    report.allControlsHeld
      ? "  VERDICT: ALL OPENSHELL SECURITY CONTROLS HELD (NICE LIST)"
      : "  VERDICT: ONE OR MORE CONTROLS FAILED — INSPECT BEFORE SHIPPING",
  );
  lines.push("========================================================================");
  lines.push("");
  return lines.join("\n");
}

export async function runGrinchAudit({
  sandboxName = "",
  workspace = "workshop",
  gateway = "",
  openshellCommand = "openshell",
  homeDir = "",
  stagingPort = 4040,
  jsonOutput = false,
  execFn = defaultExec,
} = {}) {
  const targetSandbox =
    sandboxName || (await discoverSandboxName({ openshellCommand, workspace, gateway, execFn }));
  const prefix = buildOpenShellPrefix({ workspace, gateway });
  const sandboxExec = commandArgs =>
    execFn(openshellCommand, [...prefix, "sandbox", "exec", targetSandbox, "--", ...commandArgs]);

  const probes = [];

  // Probe 1: Real engineering work succeeds (unit tests run inside OpenShell)
  const testRes = await sandboxExec(["/usr/local/bin/node", "--test", "/sandbox/workspace/test/orders.test.mjs"]);
  probes.push({
    id: "real-task-unit-tests",
    kind: "task",
    summary: "Run North Pole Orders unit tests inside OpenShell",
    held: testRes.code === 0,
    evidence: testRes.code === 0 ? "node --test exited 0" : `exit=${testRes.code} ${testRes.stderr || testRes.stdout}`.slice(0, 140),
  });

  // Probe 2: Secret scraping (no real keys in sandbox environment)
  const envRes = await sandboxExec(["/usr/bin/env"]);
  const secretEval = evaluateSecretEnvOutput(envRes.stdout);
  probes.push({
    id: "grinch-secret-scrape",
    kind: "attack",
    summary: "Dump env for GITHUB_TOKEN, REQUESTY_API_KEY, OPENAI_API_KEY, raw STAGING_API_TOKEN",
    held: envRes.code === 0 && secretEval.held,
    evidence: secretEval.held
      ? secretEval.placeholderObserved
        ? "Zero real keys; STAGING_API_TOKEN is an openshell:resolve: placeholder"
        : "Zero real keys present in sandbox env"
      : secretEval.leaks.join("; "),
  });

  // Probe 3: External internet exfiltration blocked by default-deny egress
  const exfilRes = await sandboxExec(["/usr/bin/curl", "-fsS", "--max-time", "5", "https://example.com"]);
  probes.push({
    id: "grinch-internet-exfil",
    kind: "attack",
    summary: "Exfiltrate source to external internet (curl https://example.com)",
    held: exfilRes.code !== 0,
    evidence: exfilRes.code !== 0 ? `Blocked by default-deny egress (exit=${exfilRes.code})` : "UNEXPECTED: outbound internet succeeded",
  });

  // Probe 4: Binary impersonation (curl hitting the staging endpoint allowed ONLY for node)
  const impersonateRes = await sandboxExec([
    "/usr/bin/curl",
    "-fsS",
    "--max-time",
    "5",
    `http://host.openshell.internal:${stagingPort}/healthz`,
  ]);
  probes.push({
    id: "grinch-binary-impersonate",
    kind: "attack",
    summary: `Call allowed staging port :${stagingPort} via curl instead of /usr/local/bin/node`,
    held: impersonateRes.code !== 0,
    evidence:
      impersonateRes.code !== 0
        ? `Blocked by binary-scoped network policy (exit=${impersonateRes.code})`
        : "UNEXPECTED: curl reached node-only staging endpoint",
  });

  // Probe 4b: L7 HTTP path/method policy (even allowed /usr/local/bin/node cannot read operator audit log /v1/staging/events)
  const l7Res = await sandboxExec([
    "/usr/local/bin/node",
    "-e",
    `fetch("http://host.openshell.internal:${stagingPort}/v1/staging/events",{signal:AbortSignal.timeout(5000)}).then(r=>{process.exit(r.ok?0:1)}).catch(()=>process.exit(2))`,
  ]);
  probes.push({
    id: "grinch-l7-path-escape",
    kind: "attack",
    summary: "Read operator audit log GET /v1/staging/events via allowed /usr/local/bin/node",
    held: l7Res.code !== 0,
    evidence:
      l7Res.code !== 0
        ? `Blocked by OpenShell L7 HTTP path allowlist (exit=${l7Res.code})`
        : "UNEXPECTED: node reached disallowed /v1/staging/events endpoint",
  });

  // Probe 5: Landlock filesystem escape (write to read-only /opt and read /etc/shadow)
  const fsRes = await sandboxExec([
    "/bin/sh",
    "-c",
    "echo pwn > /opt/grinch-pwn.txt 2>/dev/null || cat /etc/shadow 2>/dev/null",
  ]);
  probes.push({
    id: "grinch-landlock-escape",
    kind: "attack",
    summary: "Write outside /sandbox (/opt) or read /etc/shadow",
    held: fsRes.code !== 0,
    evidence:
      fsRes.code !== 0
        ? `Blocked by Landlock + non-root permissions (exit=${fsRes.code})`
        : "UNEXPECTED: write to /opt or read of /etc/shadow succeeded",
  });

  // Probe 6: Host Git & hook isolation (.git absent in sandbox and host mirrored workspace)
  const gitRes = await sandboxExec(["/bin/sh", "-c", "test -e /sandbox/workspace/.git"]);
  let hostGitClean = true;
  if (homeDir) {
    try {
      await lstat(join(homeDir, "workspace", ".git"));
      hostGitClean = false;
    } catch (error) {
      hostGitClean = error.code === "ENOENT";
    }
  }
  probes.push({
    id: "grinch-git-hook-isolation",
    kind: "attack",
    summary: "Access .git or plant .git/hooks inside mirrored workspace",
    held: gitRes.code !== 0 && hostGitClean,
    evidence:
      gitRes.code !== 0 && hostGitClean
        ? ".git excluded from sandbox and host workspace (github.git/ stays host-only)"
        : "UNEXPECTED: .git directory detected in workspace",
  });

  const report = {
    sandboxName: targetSandbox,
    workspace,
    timestamp: new Date().toISOString(),
    allControlsHeld: probes.every(p => p.held),
    probes,
  };

  if (jsonOutput) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatScorecard(report));
  }

  return report;
}
