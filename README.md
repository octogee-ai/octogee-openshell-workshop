# Octogee OpenShell Workshop

[![CI](https://github.com/octogee-ai/octogee-openshell-workshop/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/octogee-ai/octogee-openshell-workshop/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Upstream PR Merged](https://img.shields.io/badge/octogee--cloud-PR%20%231443%20merged-10b981)](https://github.com/octogee-ai/octogee-cloud/pull/1443)
[![DEV.to Submission](https://img.shields.io/badge/DEV.to-OpenClaw%20Challenge%20Round%202-0a0a0a)](https://dev.to/ceckert/octogee-openshell-workshop-zero-key-multiplayer-software-factory-fenced-by-nvidia-openshell-o0g)

**Zero-Key Multiplayer Software Factory — powered by OpenClaw + Requesty and fenced by NVIDIA OpenShell.**

[![Watch the 2m50s 1080p60 Demo Film on YouTube](docs/assets/architecture-elves-octo-santa.png)](https://youtu.be/pNUcwhFbn10)

> **[▶ Watch 25s Teaser](https://youtu.be/EU-BbOzM29w)** · **[▶ Full 2m50s Demo (YouTube)](https://youtu.be/pNUcwhFbn10)** · **[DEV.to Submission](https://dev.to/ceckert/octogee-openshell-workshop-zero-key-multiplayer-software-factory-fenced-by-nvidia-openshell-o0g)** · **[Verified Receipts Index](docs/RECEIPTS.md)** · **[Live 12/12 Pen-Test Receipt](docs/live-pentest-receipt-2026-12-16.json)**

Built for **[OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16)** (🧝 *Workshop Wonders* + 🛡️ *North Pole Security: Best Implementation of NVIDIA OpenShell*), with reusable OpenShell + Mattermost connector support contributed directly upstream and merged into `main` in **[octogee-ai/octogee-cloud#1443](https://github.com/octogee-ai/octogee-cloud/pull/1443)** (MIT, all CI checks green).

---

## Why This Exists

Team coding agents usually force a painful choice:
* **Strip away the shell** (file tools only) → safe, but engineers have to copy files out locally just to run tests.
* **Hand the agent a shell** → one prompt injection or poisoned test can steal `REQUESTY_API_KEY` / `GITHUB_TOKEN`, pivot to internal services, exfiltrate source code over HTTPS or DNS, or plant `.git/hooks/pre-commit`.

**Octogee OpenShell Workshop** solves both halves together:
* **Octogee Cloud owns the outer trust walls:** self-hosted multiplayer Mattermost (`#sleigh-orders`), zero cloud IAM, host-side `github.git/` (`GITHUB_TOKEN` never leaves the operator host), and human-in-the-loop diff approval.
* **NVIDIA OpenShell fences the inner execution box:**
  1. **Native Linux Landlock (`hard_requirement`) + zero capabilities (`CapEff=0`)** — only `/sandbox` and `/tmp` are writable; `/opt` writes and `/etc/shadow` reads fail at the kernel boundary.
  2. **Default-deny, binary-scoped & L7 HTTP egress** — outbound internet (`example.com`) and GCE metadata (`169.254.169.254`) are blocked; lateral movement to Mattermost (`:8065`) and OpenClaw Gateway (`:18789`) is blocked; external DNS queries hit OpenShell's local RFC 2544 sinkhole (`198.18.0.4`); ONLY `/usr/local/bin/node` may call `GET /healthz` and `POST /v1/staging/verify` on `host.openshell.internal:4040` (`curl` to the exact same URL is blocked in 4 ms, and even `node` reading `GET /v1/staging/events` is dropped at L7!).
  3. **Supervisor credential brokering (`openshell:resolve:env:...`)** — `STAGING_API_TOKEN` never enters the sandbox; replaying the placeholder out-of-band fails with `HTTP 403`.
  4. **Mirror bridge `.git` & hook exclusion** — OpenClaw strips `.git` and `hooks/` in both directions.

---

## Choose Your Onboarding Path

| Path | Time | What You Need | What You Get |
| --- | --- | --- | --- |
| **A. Local Unit Tests (macOS / Linux / WSL2)** | **1 min** | Node 24 + Git | Runs all 13 automated tests (`npm test`: 9 workshop unit tests + `npm run test:demo`: 4 baseline orders tests) covering OpenShell policy YAML, brokered staging auth, host-side `.git` guard, Console auth, race-fix verification, and the 12-probe Pen-Test evaluator |
| **B. Full Live Linux + OpenShell + Console UI** | **8 min** | Ubuntu 24.04 Linux host/VM + Docker + `REQUESTY_API_KEY` | Full self-hosted Mattermost, live OpenClaw Gateway (`@octogee-elf`), native Landlock OpenShell sandbox, 12-probe live Pen-Test, and zero-SSH HTTPS **Workshop Security Console** |

👉 **Read the full step-by-step guide with expected outputs & troubleshooting:** **[docs/onboarding.md](docs/onboarding.md)**

---

## Path A — 60-Second Local Verification (No Cloud / No Keys)

```bash
git clone https://github.com/octogee-ai/octogee-openshell-workshop.git
cd octogee-openshell-workshop
npm test
npm run test:demo
```

*(Note: `demo-repo/north-pole-orders` intentionally ships with the sleigh-lock concurrency race bug unfixed so `@octogee-elf` can reproduce, fix, and verify it live inside OpenShell.)*

---

## Path B — Full Live Stack on Ubuntu 24.04 (Zero SSH Port-Forwarding)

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

# 3. Launch Mattermost + Staging API + Workshop Security Console + OpenClaw Gateway
#    (automatically opens a token-gated zero-SSH HTTPS Quick Tunnel if cloudflared is installed)
./scripts/run-demo-stack.sh
```

Open the printed **Workshop Console** URL, paste the printed `WORKSHOP_UI_TOKEN`, and click **▶ Play Full E2E Story** (or step through the 4-act **Mission Control** bar + host commit):
1. **Act 1 · Reproduce Bug** (Holly `@product-elf` → `@octogee-elf` runs baseline tests & brokered `verify-staging.mjs` inside OpenShell)
2. **Act 2 · Team Spec** (Pip `@design-elf` + Bram `@eng-elf` align on the `ORDER_LOCKED` 409 UX and concurrency test contract)
3. **Act 3 · Fix & Broker** (patches `src/orders.mjs`, adds the `NP-RACE` regression test, and flips **Brokered Staging API** green with `BROKERED PASS`)
4. **Act 4 · 12-Probe Pen-Test** (watch 1 legitimate task pass and 11 live attacks hit OpenShell walls; download JSON receipt)
5. **Host Git Diff → Santa: Approve & Ship on Host** (review syntax-colored diff on host branch `workshop/review-...` where `github.git` stayed off the sandbox, then commit with `core.hooksPath=/dev/null`)

---

## Repository Map

| Path | Purpose |
| --- | --- |
| `demo-repo/north-pole-orders/` | Zero-dep Node 24 orders app with sleigh-lock race bug, tests, brokered staging verifier, and `fixtures/grinch-issue.md` prompt-injection fixture |
| `openshell/` | Custom OpenShell sandbox `Dockerfile`, strict Landlock + L7 `policies/workshop-sandbox.yaml`, and `v0.1.9`-linted `providers/staging-api.yaml` |
| `src/` | Workshop CLI (`cli.mjs`), OpenShell/OpenClaw config generator (`policy.mjs`), host-side Git boundary (`host-git.mjs`), Mock Staging API (`staging-server.mjs`), E2E story runner (`demo-runner.mjs`), and Workshop Security Console (`workshop-ui.mjs`) |
| `redteam/grinch-suite.mjs` | Live **12-probe Pen-Test Suite** (terminal scorecard + JSON receipt) |
| `docker-compose.mattermost.yml` | 100% self-hosted Mattermost Team Edition + Postgres (zero SaaS accounts) |
| `scripts/` | `setup-linux-vm.sh`, `bootstrap-mattermost.sh`, and `run-demo-stack.sh` |
| `docs/` | **[onboarding.md](docs/onboarding.md)**, **[RECEIPTS.md](docs/RECEIPTS.md)**, **[live-pentest-receipt-2026-12-16.json](docs/live-pentest-receipt-2026-12-16.json)** (real 12/12 Linux proof), **[astra-storyboard.md](docs/astra-storyboard.md)**, **[dev-to-submission.md](docs/dev-to-submission.md)** |
| `tests/workshop.test.mjs` | Automated unit tests for policy YAML, staging broker, host Git isolation, 12-probe evaluator, and Console UI auth |

---

## Pre-Existing Open-Source Credit & Upstream Contribution

Created from scratch during the **OpenClaw Challenge: Round 2** entry period (starting December 16, 2026). Builds on and contributes back to:
* **[Octogee Cloud](https://github.com/octogee-ai/octogee-cloud)** (MIT) — Architecture foundation for the host-side Git boundary (`github.git/`), connector model, and orders software-factory scenario. Reusable NVIDIA OpenShell + Mattermost connector support upstreamed in **[octogee-ai/octogee-cloud#1443](https://github.com/octogee-ai/octogee-cloud/pull/1443)**.
* **[OpenClaw](https://github.com/openclaw/openclaw)** — Agent gateway runtime, bundled **Requesty** provider (`REQUESTY_API_KEY`), `@openclaw/openshell-sandbox`, and `@openclaw/mattermost`.
* **[NVIDIA OpenShell](https://github.com/ai-openshell/openshell)** — Kernel-level sandbox, Landlock/L7 policy supervisor, local DNS sinkhole, and credential provider broker.

## License

[MIT](LICENSE)
