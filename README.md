# Octogee OpenShell Workshop

[![CI](https://github.com/octogee-ai/octogee-openshell-workshop/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/octogee-ai/octogee-openshell-workshop/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Upstream PR Merged](https://img.shields.io/badge/octogee--cloud-PR%20%231443%20merged-10b981)](https://github.com/octogee-ai/octogee-cloud/pull/1443)
[![DEV.to Submission](https://img.shields.io/badge/DEV.to-OpenClaw%20Challenge%20Round%202-0a0a0a)](https://dev.to/ceckert/octogee-openshell-workshop-zero-key-multiplayer-software-factory-fenced-by-nvidia-openshell-o0g)

**Zero-Key Multiplayer Software Factory — powered by OpenClaw + Requesty and fenced by NVIDIA OpenShell.**

[![Meet Octo in the 2:42 workshop film](docs/recut/final/banner.jpg)](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/Octogee-Workshop.mp4)

**[Watch the film · 2:42](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/Octogee-Workshop.mp4)** · **[Cover video · 0:25](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/Octogee-Banner.mp4)** · [Captions](docs/recut/final/Octogee-Workshop.srt) · [Release decision](docs/recut/final/07-release.json) · [Evidence index](docs/RECEIPTS.md)

The film follows a real OpenClaw conversation. Five tests and four staging checks pass. Santa receives a one-time release request in OpenClaw. The green dragon illustrates a potential prompt injection. The private-log denial comes from a separate December 16 check.

Built for **[OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16)** (🧝 *Workshop Wonders* + 🛡️ *North Pole Security: Best Implementation of NVIDIA OpenShell*), with reusable OpenShell + Mattermost connector support contributed directly upstream and merged into `main` in **[octogee-ai/octogee-cloud#1443](https://github.com/octogee-ai/octogee-cloud/pull/1443)** (MIT, all CI checks green).

---

## “Please fix it, Octo.”

Holly reports a gift going to the wrong house. Pip describes what the family should see. Bram asks for the fix. The team already put the instructions in their [project Playbook](demo-repo/north-pole-orders/AGENTS.md), using the same [runbook and decisions structure as Octogee Cloud](https://github.com/octogee-ai/octogee-cloud/blob/main/templates/tiers/default/AGENTS.md).

![Holly, Pip and Bram share an OpenClaw conversation](docs/recut/final/team.jpg)

The existing tests cover an edit before dispatch and a rejection after it. The staging check locks the order while validation is still running. [How we build](demo-repo/north-pole-orders/runbook/how-we-build.md) tells Octo how to check both. [What done means](demo-repo/north-pole-orders/runbook/what-done-means.md) gives Santa the release decision. Hosted CI runs separately on pull requests.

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
| **A. Local Unit Tests (macOS / Linux / WSL2)** | **1 min** | Node 24 + Git | Runs the workshop and baseline orders tests covering OpenShell policy YAML, brokered staging auth, host-side `.git` guard, Console auth, race-fix verification, and the 12-probe Pen-Test evaluator |
| **B. Full Live Linux + OpenShell + Console UI** | **8 min** | Ubuntu 24.04 Linux host/VM + Docker + `REQUESTY_API_KEY` | OpenClaw multiplayer dashboard with four signed-in teammates, live OpenClaw Gateway, native Landlock OpenShell sandbox, 12-probe live Pen-Test, and the evidence-only **Workshop Security Console** |

👉 **Read the full step-by-step guide with expected outputs & troubleshooting:** **[docs/onboarding.md](docs/onboarding.md)**

---

## Path A — 60-Second Local Verification (No Cloud / No Keys)

```bash
git clone https://github.com/octogee-ai/octogee-openshell-workshop.git
cd octogee-openshell-workshop
npm test
npm run test:demo
```

*(Note: `demo-repo/north-pole-orders` intentionally ships with the sleigh-lock concurrency race bug unfixed so the OpenClaw agent can reproduce, fix, and verify it live inside OpenShell.)*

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
3. **Check staging.** Read the acceptance result as well as the HTTP status. The film illustrates a possible prompt injection separately, using the [December 16 evidence](docs/live-pentest-receipt-2026-12-16.json).
4. **Santa decides on the release.** The team reviews the code and the operator confirms the host diff. In the [recorded workflow](docs/recut/README.md), a recording adapter sent the release question to OpenClaw. Santa selected **Allow once**. The operator’s host saved the verified changes to the demo branch. The standard launcher has a separate manual host commit control and does not send this request automatically.

The copyable requests for each teammate are on the Workshop Console's left pane.

---

## Repository Map

| Path | Purpose |
| --- | --- |
| `demo-repo/north-pole-orders/` | Zero-dep Node 24 orders app with sleigh-lock race bug, tests, brokered staging verifier, and `fixtures/grinch-issue.md` prompt-injection fixture |
| `openshell/` | Custom OpenShell sandbox `Dockerfile`, strict Landlock + L7 `policies/workshop-sandbox.yaml`, and `v0.1.9`-linted `providers/staging-api.yaml` |
| `src/` | Workshop CLI (`cli.mjs`), OpenShell/OpenClaw config generator (`policy.mjs`), host-side Git boundary (`host-git.mjs`), Mock Staging API (`staging-server.mjs`), demo team sign-in for the OpenClaw multiplayer dashboard (`team-proxy.mjs`), environment reset (`demo-runner.mjs`), and the evidence-only Workshop Security Console (`workshop-ui.mjs`) |
| `redteam/grinch-suite.mjs` | Live **12-probe Pen-Test Suite** (terminal scorecard + JSON receipt) |
| `docker-compose.mattermost.yml` | Optional self-hosted Mattermost channel for `--mode=mattermost` (not used by the default dashboard flow) |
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
