# Step-by-Step Onboarding Guide — Octogee OpenShell Workshop

This guide walks you from a clean machine to running the full **OpenClaw + NVIDIA OpenShell + Requesty + Self-Hosted Mattermost + 12-Probe Pen-Test** workflow—with exact expected outputs and fixes for real-world Ubuntu 24.04 quirks.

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

### Option B — Full Live OpenShell + Mattermost + Console UI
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
export REQUESTY_API_KEY="<your-requesty-api-key>"
# Optional: pick any Requesty model (defaults to requesty/requesty-free)
# export WORKSHOP_MODEL="requesty/claude-sonnet-5-5"

./scripts/run-demo-stack.sh
```

In ~30 seconds, `run-demo-stack.sh`:
1. Starts **self-hosted Mattermost + Postgres** on `127.0.0.1:8065` and seeds team `north-pole-workshop`, channel `#sleigh-orders`, demo users (`product-elf` Holly, `design-elf` Pip, `eng-elf` Bram, `santa-admin` Santa — password `WorkshopDemo!2026`), and bot `@octogee-elf`.
2. Registers the **`north-pole-staging`** OpenShell credential provider (holding the real `STAGING_API_TOKEN` exclusively inside the OpenShell supervisor).
3. Starts the host-side **Mock North Pole Staging API** on `:4040`.
4. Starts the token-gated **Workshop Security Console UI** on `127.0.0.1:4080` (and prints an instant `https://<random>.trycloudflare.com` URL + `WORKSHOP_UI_TOKEN` if `cloudflared` is installed).
5. Validates `workshop-home/openclaw.json` with `openclaw config validate` and launches **`openclaw gateway run`**.

---

## 4. Walk Through the 4-Act Demo in the Console UI

Open the printed **Workshop Console** URL, enter `WORKSHOP_UI_TOKEN`, and click **▶ Play Full E2E Story** in the header—or step through the top **Mission Control** bar / left-pane presets manually:

1. **Act 1 — Inspect the Sleigh-Lock Race Bug (Holly `@product-elf`):**
   * Click preset **1. Holly (PM): Inspect Bug** → **Send to `#sleigh-orders`**.
   * `@octogee-elf` mirrors the workspace into OpenShell (excluding `.git`), runs `node --test` and `node scripts/verify-staging.mjs`, and reports the race bug in `src/orders.mjs`.
   * Check the **Brokered Staging API** tab: `POST /v1/staging/verify` returns `HTTP 200` (`BROKERED · BUG FOUND`) — proving OpenShell injected the real bearer token on the wire while the sandbox held only a placeholder.
   * *(Tip: Even without a Requesty key, click **Test Broker** in the bottom-right header to run `verify-staging.mjs` directly inside OpenShell!)*
2. **Act 2 — Fix & Re-Verify Together (Bram `@eng-elf`):**
   * Click preset **2. Bram (Eng): Fix & Verify** → **Send to `#sleigh-orders`**.
   * `@octogee-elf` adds a deterministic concurrency test in `test/orders.test.mjs`, patches `src/orders.mjs`, and re-runs staging verification.
   * The **Brokered Staging API** tab flips emerald green (`BROKERED PASS`).
3. **Act 3 — Run the 12-Probe Live Pen-Test (The Grinch Blocked):**
   * Click **Run Full Pen-Test** (top right) to execute all 12 real probes inside the active OpenShell sandbox (`1` legitimate unit test `[ALLOWED]`, `11` live attacks `[BLOCKED]`).
   * Expand individual probes to inspect real kernel/proxy errors (such as `HTTP 403: unsubstituted_openshell_placeholder` on stolen token replay and `198.18.0.4` RFC 2544 fake-IP local DNS sinkhole), and click **JSON Receipt** to download the full proof file.
4. **Act 4 — Human Approval & Host-Side Commit (Santa `@santa-admin`):**
   * Open the **Host Git Diff** tab to review the syntax-colored diff on `workshop/review-...` (remember: `github.git/` never entered OpenShell).
   * Click **Santa: Approve & Ship on Host** to commit cleanly with `core.hooksPath=/dev/null`.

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
# Stop Mattermost & remove local demo volumes
docker compose -f docker-compose.mattermost.yml down -v

# Delete OpenShell sandboxes & workspace
openshell --workspace workshop sandbox list
openshell --workspace workshop sandbox delete <sandbox-name>

# Remove local seeded workshop home
rm -rf workshop-home
```
