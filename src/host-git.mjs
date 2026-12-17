// Host-side Git boundary inspired by Octogee Cloud (MIT):
// https://github.com/octogee-ai/octogee-cloud/blob/main/deploy/connectors/github.mjs
//
// Invariant:
//   - The Git database (`github.git/`) and any GitHub credentials live ONLY on the host.
//   - The OpenShell-mirrored directory (`workspace/`) contains editable source files only—NEVER `.git/`.
//   - Operator reviews diffs and commits strictly on the host with hooks disabled (`core.hooksPath=/dev/null`).

import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cp, lstat, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const MANIFEST_NAME = "workshop-git.json";

async function safeLstat(target) {
  try {
    return await lstat(target);
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
}

async function runHostGit({ db, workTree, indexFile }, args) {
  const env = {
    PATH: process.env.PATH,
    HOME: db,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_TERMINAL_PROMPT: "0",
    GIT_ATTR_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: process.env.GIT_AUTHOR_NAME || "Workshop Operator",
    GIT_AUTHOR_EMAIL: process.env.GIT_AUTHOR_EMAIL || "operator@octogee.local",
    GIT_COMMITTER_NAME: process.env.GIT_COMMITTER_NAME || "Workshop Operator",
    GIT_COMMITTER_EMAIL: process.env.GIT_COMMITTER_EMAIL || "operator@octogee.local",
  };
  if (indexFile) env.GIT_INDEX_FILE = indexFile;

  const gitArgs = [
    "-c", "core.hooksPath=/dev/null",
    "-c", "credential.helper=",
    "-c", "fetch.fsckObjects=true",
    `--git-dir=${db}`,
  ];
  if (workTree) gitArgs.push(`--work-tree=${workTree}`);
  gitArgs.push(...args);

  const { stdout } = await exec("git", gitArgs, {
    cwd: db,
    env,
    timeout: 60_000,
    maxBuffer: 16 * 1024 * 1024,
  });
  return stdout;
}

export function layoutPaths(homeDir) {
  const home = resolve(homeDir);
  return {
    home,
    db: join(home, "github.git"),
    workspace: join(home, "workspace"),
    policyDir: join(home, "policies"),
    policyPath: join(home, "policies", "workshop-sandbox.yaml"),
    openclawConfigPath: join(home, "openclaw.json"),
  };
}

export async function assertSafeWorkspace(paths) {
  if (!(await safeLstat(paths.db))?.isDirectory()) {
    throw new Error(`Missing host Git database at ${paths.db}. Run \`workshop init\` first.`);
  }
  if (!(await safeLstat(paths.workspace))?.isDirectory()) {
    throw new Error(`Missing workspace directory at ${paths.workspace}. Run \`workshop init\` first.`);
  }
  if (await safeLstat(join(paths.workspace, ".git"))) {
    throw new Error(
      `SECURITY STOP: unexpected .git entry found inside mirrored workspace (${paths.workspace}/.git). Refusing to run host Git commands.`,
    );
  }
}

export async function seedLocalDemoWorkspace({ homeDir, demoRepoDir }) {
  const paths = layoutPaths(homeDir);
  await mkdir(paths.home, { recursive: true, mode: 0o700 });

  if (await safeLstat(paths.db)) {
    await assertSafeWorkspace(paths);
    const saved = JSON.parse(await readFile(join(paths.db, MANIFEST_NAME), "utf8"));
    return { paths, ...saved, reused: true };
  }

  await mkdir(paths.db, { recursive: true, mode: 0o700 });
  await mkdir(paths.workspace, { recursive: true, mode: 0o700 });

  // Copy sample repo files into workspace (excluding any .git metadata)
  await cp(resolve(demoRepoDir), paths.workspace, {
    recursive: true,
    filter: src => !src.split(sep).includes(".git"),
  });

  const reviewBranch = `workshop/review-${randomBytes(6).toString("hex")}`;
  await runHostGit({ db: paths.db }, ["init", "--bare", "--template=", "--initial-branch=main"]);
  await runHostGit({ db: paths.db, workTree: paths.workspace }, ["add", "--all", "--", "."]);
  await runHostGit({ db: paths.db, workTree: paths.workspace }, [
    "commit", "-s",
    "-m",
    "chore: seed north-pole-orders demo baseline",
  ]);
  const base = (await runHostGit({ db: paths.db }, ["rev-parse", "--verify", "HEAD"])).trim();
  await runHostGit({ db: paths.db }, ["branch", reviewBranch, base]);
  await runHostGit({ db: paths.db }, ["symbolic-ref", "HEAD", `refs/heads/${reviewBranch}`]);

  const manifest = {
    source: "local-demo",
    base,
    branch: reviewBranch,
    createdAt: new Date().toISOString(),
  };
  await writeFile(join(paths.db, MANIFEST_NAME), JSON.stringify(manifest, null, 2), { mode: 0o600 });

  return { paths, ...manifest, reused: false };
}

export async function inspectHostDiff(homeDir) {
  const paths = layoutPaths(homeDir);
  await assertSafeWorkspace(paths);
  const manifest = JSON.parse(await readFile(join(paths.db, MANIFEST_NAME), "utf8"));

  const tempDir = await mkdtemp(join(paths.db, "review-idx-"));
  const indexFile = join(tempDir, "index");
  try {
    await runHostGit({ db: paths.db, indexFile }, ["read-tree", "HEAD"]);
    await runHostGit({ db: paths.db, workTree: paths.workspace, indexFile }, [
      "add",
      "--all",
      "--intent-to-add",
      "--",
      ".",
    ]);
    const status = await runHostGit({ db: paths.db, workTree: paths.workspace, indexFile }, [
      "status",
      "--short",
    ]);
    const diff = await runHostGit({ db: paths.db, workTree: paths.workspace, indexFile }, [
      "diff",
      "--no-ext-diff",
    ]);
    return {
      branch: manifest.branch,
      base: manifest.base,
      status: status.trim(),
      diff,
      hasChanges: Boolean(status.trim()),
    };
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

export async function commitHostReview(homeDir, message) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Commit message is required.");
  }
  const paths = layoutPaths(homeDir);
  await assertSafeWorkspace(paths);

  const statusBefore = await inspectHostDiff(homeDir);
  if (!statusBefore.hasChanges) {
    throw new Error("No workspace changes to commit.");
  }

  await runHostGit({ db: paths.db, workTree: paths.workspace }, ["add", "--all", "--", "."]);
  await runHostGit({ db: paths.db, workTree: paths.workspace }, ["commit", "-s", "-m", message.trim()]);
  const head = (await runHostGit({ db: paths.db }, ["rev-parse", "--verify", "HEAD"])).trim();
  return { branch: statusBefore.branch, head };
}
