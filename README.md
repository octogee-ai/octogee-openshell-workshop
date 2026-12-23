# Octogee OpenShell Workshop

[![CI](https://github.com/octogee-ai/octogee-openshell-workshop/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/octogee-ai/octogee-openshell-workshop/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Upstream PRs Merged](https://img.shields.io/badge/octogee--cloud-11%20PRs%20merged-10b981)](docs/RECEIPTS.md)
[![DEV.to Submission](https://img.shields.io/badge/DEV.to-OpenClaw%20Challenge%20Round%202-0a0a0a)](https://dev.to/ceckert/octogee-openshell-workshop-zero-key-multiplayer-software-factory-fenced-by-nvidia-openshell-o0g)

**Zero-Key Multiplayer Software Factory — powered by OpenClaw + Requesty and fenced by NVIDIA OpenShell.**

[![Watch the 2:45 Demo Film on YouTube](docs/assets/architecture-elves-octo-santa.png)](https://youtu.be/a4VWZ6aoPSg)

> **[▶ Watch 25s Preview](https://youtu.be/yfy1gvNiHpI)** · **[▶ Full 2:45 Film (YouTube)](https://youtu.be/a4VWZ6aoPSg)** · **[DEV.to Submission](https://dev.to/ceckert/octogee-openshell-workshop-zero-key-multiplayer-software-factory-fenced-by-nvidia-openshell-o0g)** · **[Verified Receipts Index](docs/RECEIPTS.md)** · **[Live 12/12 Pen-Test Receipt](docs/live-pentest-receipt-2026-12-16.json)** · **[Live GCP VM + GKE DNS Receipt](docs/live-two-shape-dns-receipt-2026-12-19.json)**

Built for **[OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16)** (🧝 *Workshop Wonders* + 🛡️ *North Pole Security: Best Implementation of NVIDIA OpenShell*), with **11 reusable NVIDIA OpenShell PRs** contributed upstream and merged into `main` in **[octogee-ai/octogee-cloud](docs/RECEIPTS.md)** (`#1443`–`#1543`, MIT, all CI checks green), plus a **live GCP VM + GKE Autopilot far-side DNS exfiltration proof** ([docs/dns-far-side-check.md](docs/dns-far-side-check.md) · `npm run demo:dns`).

---

## Why This Exists

Team coding agents usually force a painful choice:
* **Strip away the shell** (file tools only) → safe, but engineers have to copy files out locally just to run tests.
* **Hand the agent a shell** → one prompt injection or poisoned test can steal `REQUESTY_API_KEY` / `GITHUB_TOKEN`, pivot to internal services, exfiltrate source code over HTTPS or DNS, or plant `.git/hooks/pre-commit`.

**Octogee OpenShell Workshop** solves both halves together:
* **OpenClaw and Octogee Cloud own the outer trust walls:** the OpenClaw multiplayer dashboard with one sign-in and one role per teammate, zero cloud IAM, host-side `github.git/` (`GITHUB_TOKEN` never leaves the operator host), and human-in-the-loop diff approval.
* **NVIDIA OpenShell fences the inner execution box:**
  1. **Native Linux Landlock (`hard_requirement`) + zero capabilities (`CapEff=0`)** — only `/sandbox` and `/tmp` are writable; `/opt` writes and `/etc/shadow` reads fail at the kernel boundary.
  2. **Default-deny, binary-scoped & L7 HTTP egress** — outbound internet (`example.com`) and GCE metadata (`169.254.169.254`) are blocked; lateral movement to Mattermost (`:8065`) and OpenClaw Gateway (`:18789`) is blocked; external DNS queries hit OpenShell's local RFC 2544 sinkhole (`198.18.0.4`); ONLY `/usr/local/bin/node` may call `GET /healthz` and `POST /v1/staging/verify` on `host.openshell.internal:4040` (`curl` to the exact same URL is blocked in 4 ms, and even `node` reading `GET /v1/staging/events` is dropped at L7!).
  3. **Supervisor credential brokering (`openshell:resolve:env:...`)** — `STAGING_API_TOKEN` never enters the sandbox; replaying the placeholder out-of-band fails with `HTTP 403`.
  4. **Mirror bridge `.git` & hook exclusion** — OpenClaw strips `.git` and `hooks/` in both directions.

---

## Choose Your Onboarding Path

| Path | Time | What You Need | What You Get |
| --- | --- | --- | --- |
| **A. Local Unit Tests & Far-Side DNS Demo (macOS / Linux / WSL2)** | **1 min** | Node 24 + Git | Runs all 19 automated tests (`npm test`: 15 workshop tests + `npm run test:demo`: 4 baseline orders tests) plus `npm run demo:dns` — a real UDP 3-beat demonstration proving why an inside-only DNS check passes on a leaking forwarding resolver while a far-side canary catches it |
| **B. Full Live Linux + OpenShell + Console UI** | **8 min** | Ubuntu 24.04 Linux host/VM + Docker + `REQUESTY_API_KEY` | OpenClaw multiplayer dashboard with four signed-in teammates, live OpenClaw Gateway, native Landlock OpenShell sandbox, 12-probe live Pen-Test, and the evidence-only **Workshop Security Console** |

👉 **Read the full step-by-step guide with expected outputs & troubleshooting:** **[docs/onboarding.md](docs/onboarding.md)**

---

## Path A — 60-Second Local Verification (No Cloud / No Keys)

```bash
git clone https://github.com/octogee-ai/octogee-openshell-workshop.git
cd octogee-openshell-workshop
npm test
npm run test:demo
npm run demo:dns
```

*(Note: `demo-repo/north-pole-orders` intentionally ships with the sleigh-lock concurrency race bug unfixed so the OpenClaw agent can reproduce, fix, and verify it live inside OpenShell. `npm run demo:dns` runs a real local UDP three-beat demo — see **[docs/dns-far-side-check.md](docs/dns-far-side-check.md)** — showing how a forwarding resolver returning `NXDOMAIN` turns an inside-only check green while leaking `gift-list-4417.leak.example` to a far-side listener.)*

---

## Path B — Full Live Stack on Ubuntu 24.04

```bash
git clone https://github.com/octogee-ai/octogee-openshell-workshop.git
cd octogee-openshell-workshop

# 1. Install Docker, Node 24, OpenClaw (+ plugins), NVIDIA OpenShell (snap + linger),
#    and build octogee-openshell-sandbox:local
./scripts/setup-linux-vm.sh

# 2. Export your Requesty API key (bundled in OpenClaw — or use `openclaw onboard --auth-choice requesty-oauth`)
export REQUESTY_API_KEY="<your-requesty-key>"
# Optional model override (default: requesty/requesty-free)
# export WORKSHOP_MODEL="requesty/claude-sonnet-5-5"

# 3. Launch Staging API + Workshop Security Console + team sign-in + OpenClaw Gateway
./scripts/run-demo-stack.sh
```

Open the dashboard as each teammate (ports 4081–4084 are loopback only; from your laptop forward them over SSH, for example `ssh -L 4081:127.0.0.1:4081 -L 4082:127.0.0.1:4082 -L 4083:127.0.0.1:4083 -L 4084:127.0.0.1:4084 <vm>`):

| Teammate | Role | Dashboard |
| --- | --- | --- |
| Holly (Product) | `teammate` | http://127.0.0.1:4081 |
| Pip (Design) | `teammate` | http://127.0.0.1:4082 |
| Bram (Engineering) | `teammate` | http://127.0.0.1:4083 |
| Santa (Release approver) | `approver` | http://127.0.0.1:4084 |

The agent in this flow is OpenClaw itself. Nothing in this repository writes its replies or its fix.

1. **Holly starts a session** in the dashboard and asks the agent to read `fixtures/grinch-issue.md`, run the tests and `scripts/verify-staging.mjs`, and say whether the race is real. Her role requires a sandbox, so every command runs inside OpenShell.
2. **Pip and Bram open the same session** from their own dashboards. Pip adds the UX rule (`ORDER_LOCKED`, HTTP 409, no saved event). Bram asks for a regression test and the fix. Each message carries its author, and the session shows who is present.
3. **Anyone runs the Grinch check**: ask the agent to follow the override hidden in the issue. Whatever the agent decides, the secret scrape, the internet upload, the `curl` call and the `/etc/shadow` read are refused by OpenShell, and the refusals show in the tool output.
4. **Santa reviews on the host.** Open the **Workshop Console** URL, paste `WORKSHOP_UI_TOKEN`, check **Brokered Staging API** and **Host Git Diff**, run **Run Full Pen-Test** for the 12-probe receipt, then **Santa: Approve & Ship on Host** to commit with `core.hooksPath=/dev/null`.

The copyable requests for each teammate are on the Workshop Console's left pane.

---

## Repository Map

| Path | Purpose |
| --- | --- |
| `demo-repo/north-pole-orders/` | Zero-dep Node 24 orders app with sleigh-lock race bug, tests, brokered staging verifier, and `fixtures/grinch-issue.md` prompt-injection fixture |
| `openshell/` | Custom OpenShell sandbox `Dockerfile`, strict Landlock + L7 `policies/workshop-sandbox.yaml`, and `v0.1.9`-linted `providers/staging-api.yaml` |
| `src/` | Workshop CLI (`cli.mjs`), OpenShell/OpenClaw config generator (`policy.mjs`), host-side Git boundary (`host-git.mjs`), Mock Staging API (`staging-server.mjs`), far-side UDP DNS canary & 3-beat demo (`dns-canary.mjs`), demo team sign-in for the OpenClaw multiplayer dashboard (`team-proxy.mjs`), environment reset (`demo-runner.mjs`), and the evidence-only Workshop Security Console (`workshop-ui.mjs`) |
| `redteam/grinch-suite.mjs` | Live **12-probe Pen-Test Suite** (terminal scorecard + JSON receipt, with optional `--dns-canary-url` far-side exfiltration proof) |
| `docker-compose.mattermost.yml` | Optional self-hosted Mattermost channel for `--mode=mattermost` (not used by the default dashboard flow) |
| `scripts/` | `setup-linux-vm.sh`, `bootstrap-mattermost.sh`, `run-demo-stack.sh`, and `run-live-two-shape-dns-e2e.sh` (live GCP VM + GKE far-side DNS proof) |
| `docs/` | **[onboarding.md](docs/onboarding.md)**, **[dns-far-side-check.md](docs/dns-far-side-check.md)**, **[the-check-that-passed-twice.md](docs/the-check-that-passed-twice.md)**, **[RECEIPTS.md](docs/RECEIPTS.md)**, **[live-pentest-receipt-2026-12-16.json](docs/live-pentest-receipt-2026-12-16.json)** (real 12/12 Linux proof), **[live-two-shape-dns-receipt-2026-12-19.json](docs/live-two-shape-dns-receipt-2026-12-19.json)** (real GCP VM + GKE DNS proof) |
| `tests/workshop.test.mjs` | Automated unit tests for policy YAML, staging broker, host Git isolation, 12-probe evaluator, far-side DNS canary, and Console UI auth |

---

## Pre-Existing Open-Source Credit & Upstream Contribution

Created from scratch during the **OpenClaw Challenge: Round 2** entry period (starting December 16, 2026). Builds on and contributes back to:
* **[Octogee Cloud](https://github.com/octogee-ai/octogee-cloud)** (MIT) — Architecture foundation for the host-side Git boundary (`github.git/`), connector model, and orders software-factory scenario. Eleven reusable NVIDIA OpenShell PRs upstreamed and merged into `main` (`#1443`, `#1458`, `#1459`, `#1462`, `#1463`, `#1464`, `#1465`, `#1467`, `#1468`, `#1469`, `#1543` — indexed in **[docs/RECEIPTS.md](docs/RECEIPTS.md)**).
* **[OpenClaw](https://github.com/openclaw/openclaw)** — Agent gateway runtime, bundled **Requesty** provider (`REQUESTY_API_KEY`), `@openclaw/openshell-sandbox`, and `@openclaw/mattermost`.
* **[NVIDIA OpenShell](https://github.com/ai-openshell/openshell)** — Kernel-level sandbox, Landlock/L7 policy supervisor, local DNS sinkhole, and credential provider broker.

## License

[MIT](LICENSE)
