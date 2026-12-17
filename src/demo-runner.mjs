// Resets the disposable workshop environment to the unfixed baseline: host workspace,
// host-side Git database, staging event log, and the copy inside the OpenShell sandbox.

import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import { promisify } from "node:util";
import { buildOpenShellPrefix, discoverSandboxName } from "../redteam/grinch-suite.mjs";
import { layoutPaths, seedLocalDemoWorkspace } from "./host-git.mjs";

const exec = promisify(execFile);

async function runCmd(command, args, timeoutMs = 25_000) {
  try {
    const { stdout, stderr } = await exec(command, args, {
      encoding: "utf8",
      timeout: timeoutMs,
      maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, PATH: `/snap/bin:${process.env.PATH || ""}` },
    });
    return { code: 0, stdout: stdout.trim(), stderr: stderr.trim() };
  } catch (error) {
    const stdout = String(error.stdout || "").trim();
    const stderr = String(error.stderr || "").trim();
    return {
      code: typeof error.code === "number" ? error.code : 1,
      stdout,
      stderr: stderr || (stdout ? "" : String(error.message || "").trim()),
    };
  }
}

export async function syncWorkspaceToOpenShell({
  openshellCommand = "openshell",
  workspace = "workshop",
  gateway = "",
  sandboxName = "",
  hostWorkspaceDir,
  execFn = runCmd,
}) {
  const target =
    sandboxName || (await discoverSandboxName({ openshellCommand, workspace, gateway, execFn }));
  const prefix = buildOpenShellPrefix({ workspace, gateway });
  await execFn(openshellCommand, [...prefix, "sandbox", "exec", target, "--", "rm", "-rf", "/sandbox/workspace"]);
  const up = await execFn(openshellCommand, [
    ...prefix,
    "sandbox",
    "upload",
    "--no-git-ignore",
    target,
    hostWorkspaceDir,
    "/sandbox",
  ]);
  if (up.code !== 0) {
    throw new Error(`OpenShell workspace sync failed: ${up.stderr || up.stdout}`);
  }
  return target;
}

export async function resetDisposableEnvironment({
  homeDir,
  demoRepoDir,
  stagingUrl,
  openshellCommand = "openshell",
  workspace = "workshop",
  gateway = "",
  sandboxName = "",
  execFn = runCmd,
}) {
  const paths = layoutPaths(homeDir);
  await rm(paths.db, { recursive: true, force: true });
  await rm(paths.workspace, { recursive: true, force: true });
  const seeded = await seedLocalDemoWorkspace({ homeDir, demoRepoDir });

  // Clear host staging events log
  if (stagingUrl) {
    await fetch(`${stagingUrl.replace(/\/+$/, "")}/v1/staging/reset`, {
      method: "POST",
      signal: AbortSignal.timeout(5_000),
    }).catch(() => {});
  }

  // Re-sync clean unfixed workspace into live OpenShell sandbox
  let syncedSandbox = "";
  try {
    syncedSandbox = await syncWorkspaceToOpenShell({
      openshellCommand,
      workspace,
      gateway,
      sandboxName,
      hostWorkspaceDir: paths.workspace,
      execFn,
    });
  } catch {
    syncedSandbox = "";
  }

  return {
    ok: true,
    branch: seeded.branch,
    base: seeded.base,
    syncedSandbox,
  };
}
