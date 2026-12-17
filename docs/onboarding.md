# Step-by-Step Onboarding Guide — Octogee OpenShell Workshop

This guide walks you from a clean machine to running the full **OpenClaw multiplayer dashboard + NVIDIA OpenShell + Requesty + 12-Probe Pen-Test** workflow—with exact expected outputs and fixes for real-world Ubuntu 24.04 quirks.

---

## 1. Prerequisites

### Option A — Local Unit Tests Only (macOS, Linux, or WSL2)
* **Node.js 24+** (`node --version`) and **Git**
* No Docker, no API keys, no cloud account needed:
  ```bash
  git clone https://github.com/octogee-ai/octogee-openshell-workshop.git
  cd octogee-openshell-workshop
  npm test
  npm run test:demo
  ```
  Expected result: **13/13 tests pass** (`9` workshop unit tests + `4` baseline orders tests) in ~1–2 seconds.

*(Optional local UI preview without OpenShell/Docker: run `node src/cli.mjs init --mode=local && MATTERMOST_URL="" node src/cli.mjs ui` and open `http://127.0.0.1:4080` with the printed access token to inspect the Console UI, OpenShell Policy YAML, and Host Git Diff boundary offline.)*

### Option B — OpenClaw multiplayer dashboard with OpenShell
* **Ubuntu 24.04 LTS (amd64)** — a disposable 4 vCPU / 16 GB RAM / 50 GB disk VM works cleanly (for example, GCP `e2-standard-4` with `--no-service-account --no-scopes` so the VM has zero cloud IAM).
* **Native Linux Landlock LSM enabled** (default on Ubuntu 24.04 kernels):
  ```bash
  grep -qw landlock /sys/kernel/security/lsm && echo "Landlock active!"
  ```
* **A Requesty API key** (from [requesty.ai](https://requesty.ai), or OAuth via `openclaw onboard --auth-choice requesty-oauth`). OpenClaw bundles the `requesty` provider out of the box—you can also override `WORKSHOP_MODEL` to any OpenAI/Anthropic model if preferred.

---

## 2. One-Pass Linux VM Bootstrap

```bash
git clone https://github.com/octogee-ai/octogee-openshell-workshop.git
cd octogee-openshell-workshop
chmod go-w .  # Dedicated demo clone. OpenShell checks the policy directory and its parents.
./scripts/setup-linux-vm.sh
```

What `setup-linux-vm.sh` installs and configures:
1. Checks `/sys/kernel/security/lsm` for `landlock`.
2. Installs **Docker Engine**, **Node.js 24**, `jq`, `git`, and `openssh-client`.
3. Installs **OpenClaw** plus `@openclaw/openshell-sandbox` and `@openclaw/mattermost`.
4. Installs **NVIDIA OpenShell** via `OPENSHELL_INSTALL_METHOD=snap` and enables **`sudo loginctl enable-linger "$USER"`** so the local mTLS OpenShell user-gateway persists across SSH sessions.
5. Builds the custom unprivileged sandbox image **`octogee-openshell-sandbox:local`** from `openshell/Dockerfile` (Node 24, Python 3, GNU coreutils/findutils, `curl`, non-root `sandbox` UID `1000660000`).
6. Creates the `workshop` OpenShell workspace and seeds `workshop-home/`.

*(Optional — for zero-SSH HTTPS browser access without opening any firewall ports, install `cloudflared` once:)*
```bash
curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o /tmp/cloudflared
sudo install -m 0755 /tmp/cloudflared /usr/local/bin/cloudflared
rm -f /tmp/cloudflared
```

---

## 3. Launch the Full Demo Stack

```bash
read -rsp "Requesty key " REQUESTY_API_KEY && echo
export REQUESTY_API_KEY
# Optional: pick any Requesty model (defaults to requesty/requesty-free)
# export WORKSHOP_MODEL="requesty/claude-sonnet-5-5"

# Use a separate project copy and staging provider per recording.
export OPENSHELL_WORKSPACE="take-$(date +%s)"
export WORKSHOP_HOME="$PWD/workshop-home/$OPENSHELL_WORKSPACE"
./scripts/run-demo-stack.sh
```

For another take, stop the current stack, choose a fresh pair of names and start a new conversation. Reusing an existing staging provider stops startup to preserve the previous take.

In ~30 seconds, `run-demo-stack.sh`:
1. Registers the **`north-pole-staging`** OpenShell credential provider (holding the real `STAGING_API_TOKEN` exclusively inside the OpenShell supervisor).
2. Starts the host-side **Mock North Pole Staging API** on `:4040`.
3. Starts the token-gated **Workshop Security Console** on `127.0.0.1:4080`. It shows host-side evidence only and cannot post into the team session.
4. Starts **team sign-in** on `127.0.0.1:4081`–`4084`: one loopback port per synthetic teammate, standing in for an identity-aware proxy such as Cloudflare Access. Once the Gateway answers, it signs each teammate in and gives Santa the `approver` role.
5. Validates `workshop-home/openclaw.json` with `openclaw config validate` and launches **`openclaw gateway run`** in OpenClaw's multiplayer configuration (`gateway.auth.mode: "trusted-proxy"`, `gateway.roles`).

The sign-in ports authenticate nobody. They bind to loopback only; reach them over SSH port forwarding and never through a tunnel.

---

## 4. Walk Through the Demo in the OpenClaw Multiplayer Dashboard

Open the dashboard as each teammate (ports 4081–4084 are loopback only; from your laptop forward them over SSH, for example `ssh -L 4081:127.0.0.1:4081 -L 4082:127.0.0.1:4082 -L 4083:127.0.0.1:4083 -L 4084:127.0.0.1:4084 <vm>`):

| Teammate | Role | Dashboard |
| --- | --- | --- |
| Holly (Product) | `teammate` | http://127.0.0.1:4081 |
| Pip (Design) | `teammate` | http://127.0.0.1:4082 |
| Bram (Engineering) | `teammate` | http://127.0.0.1:4083 |
| Santa (Release approver) | `approver` | http://127.0.0.1:4084 |

The launcher signs the four synthetic teammates in and assigns their roles. In each dashboard, open the signed-in teammate’s profile, set the display name and choose the matching [portrait](assets/avatars/) before recording. Save and verify the name and photo in the shared session. Octo’s avatar lives in the gateway configuration. The team sees the same project Playbook that Octo reads, starting with [AGENTS.md](../demo-repo/north-pole-orders/AGENTS.md). [How we build](../demo-repo/north-pole-orders/runbook/how-we-build.md) lists the local CI and staging commands. [What done means](../demo-repo/north-pole-orders/runbook/what-done-means.md) defines the release gate.

1. **Holly** opens a session and asks Octo to investigate the family’s missed address change. Check for both the unit test results and the staging result.
2. **Pip** joins from her dashboard and describes what the family should see. **Bram** then asks “Please fix it, Octo.” Look for a failing regression test, the service change and both checks running again. A local-only check leaves staging unverified.
3. **Check staging.** Read the acceptance result as well as the HTTP status. The film illustrates a possible prompt injection separately, using the [December 16 evidence](live-pentest-receipt-2026-12-16.json).
4. **Prepare the review.** A teammate session gets its own copy of the project. The shared project at `/sandbox/agent` is read-only. The session’s edits stay in `north-pole-orders` in its private workspace. Compare the service and test files with the baseline on the host. The console’s host diff does not automatically include those private edits. Have the operator review and import the intended changes before using host approval. An empty diff is not a release.
5. **Santa decides on the release.** The team reviews the code and the operator confirms the host diff. In the [recorded workflow](recut/README.md), a recording adapter sent the release question to OpenClaw. Santa selected **Allow once**. The operator’s host saved the verified changes to the demo branch. The standard launcher has a separate manual host commit control and does not send this request automatically.

The copyable requests for each teammate are on the Workshop Console's left pane.

*(Tip: without a model key, **Test Broker** on the Workshop Console still runs `verify-staging.mjs` directly inside OpenShell.)*

---

## 5. Troubleshooting (Verified Ubuntu 24.04 Fixes)

| Symptom | Cause | Fix |
| --- | --- | --- |
| `v0.1.13 publishes no Debian package for amd64` | Newer OpenShell releases dropped `.deb` packages | Install with `OPENSHELL_INSTALL_METHOD=snap` (already handled by `setup-linux-vm.sh`) |
| `connect error: transport error` or sandbox stuck in `Error` after reconnecting SSH | `snap.openshell.user-gateway.service` stops when SSH logs out without lingering | Run `sudo loginctl enable-linger "$USER"` and recreate the sandbox |
| `failed to read sandbox policy ... Permission denied (os error 13)` | Ubuntu snap confinement blocks reading hidden dot-directories directly under `$HOME` (`~/.something/...`) | Keep `WORKSHOP_HOME` in a non-hidden path such as `~/octogee-openshell-workshop/workshop-home` (default) |
| `openshell sandbox upload` fails with `failed to run git rev-parse` | Snap-confined `openshell` does not have host `git` on its internal `PATH` | Pass `--no-git-ignore` (our workspace intentionally contains no `.git`) |
| `docker: permission denied` right after `setup-linux-vm.sh` | Current shell hasn't picked up the new `docker` group | Run `newgrp docker` or start a fresh SSH session |

---

## 6. Clean Teardown

When you're finished testing:

```bash
# Delete OpenShell sandboxes & workspace
openshell --workspace workshop sandbox list
openshell --workspace workshop sandbox delete <sandbox-name>

# Remove local seeded workshop home
rm -rf workshop-home
```
