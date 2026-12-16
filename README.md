# Octogee OpenShell Workshop

**Zero-Key Multiplayer Software Factory — powered by OpenClaw and fenced by NVIDIA OpenShell.**

Built for **OpenClaw Challenge: Round 2** (🧝 *Workshop Wonders* + 🛡️ *North Pole Security: Best Implementation of NVIDIA OpenShell*).

## What It Solves

Team coding agents face an ugly trade-off:
- Give the agent a shell to run tests, and a prompt injection or poisoned test can steal `OPENAI_API_KEY` / `GITHUB_TOKEN`, tamper with `.git/hooks`, or exfiltrate source code to the internet.
- Strip the shell away (file tools only), and engineers have to copy code out manually just to run tests.

**Octogee OpenShell Workshop** resolves that trade-off by combining **OpenClaw**, **NVIDIA OpenShell**, and **Octogee Cloud's** host-side Git review boundary:

1. **Native Linux Landlock (`hard_requirement`):** Agent execution is fenced to `/sandbox` and `/tmp`; system paths are read-only and host directories (`~/.ssh`, `github.git/`, operator config) are unreachable.
2. **Default-Deny, Binary-Scoped Network Egress:** Outbound internet is completely blocked by default. Only `/usr/local/bin/node` may contact the local North Pole Staging API on `host.openshell.internal:4040`—`curl`, `python3`, and all external domains are rejected.
3. **Zero-Secret Sandbox + OpenShell Credential Brokering:** `GITHUB_TOKEN` stays strictly on the operator host. `STAGING_API_TOKEN` is stored in an OpenShell credential provider—the sandbox sees only an `openshell:resolve:env:...` placeholder while the trusted OpenShell supervisor injects the real token on approved requests.
4. **Mirror Bridge `.git` & Hook Exclusion:** OpenClaw's `@openclaw/openshell-sandbox` mirror bridge excludes `.git` and `hooks/` in both directions, so malicious code in the sandbox cannot plant a host `.git/hooks/pre-commit` payload.
5. **Three Modes (Self-Hosted First):**
   - `--mode=mattermost` *(default)* — 100% self-hosted multiplayer Mattermost (`docker-compose.mattermost.yml`) with pre-seeded `product-elf`, `design-elf`, and `eng-elf` personas—zero external SaaS accounts required.
   - `--mode=local` — Zero-container quickstart with OpenClaw Control UI/CLI and a local bare Git remote.
   - `--mode=slack` — Optional Slack Socket Mode adapter for teams with an existing Slack workspace.

## Repository Layout

| Path | Purpose |
| --- | --- |
| `demo-repo/north-pole-orders/` | Self-contained Node 24 orders service with a shipping-address / sleigh-lock concurrency race bug, tests, staging verifier, and canary release check |
| `openshell/Dockerfile` | Custom unprivileged sandbox image meeting OpenClaw's OpenShell image contract |
| `openshell/policies/workshop-sandbox.yaml` | Declarative OpenShell policy (Landlock `hard_requirement`, deny-all default egress, binary-scoped staging rule) |
| `openshell/providers/staging-api.yaml` | OpenShell provider profile for brokered staging API credential injection |
| `src/` | Workshop CLI (`init`, `start`, `staging`, `review`, `pr`, `audit`), OpenClaw config generator, host-side Git boundary, and Mock North Pole Staging API |
| `redteam/` | The **Grinch Red-Team Suite** (5 live attack probes + Naughty-or-Nice security scorecard) |
| `scripts/setup-linux-vm.sh` | One-pass Ubuntu 24.04 Linux VM bootstrap (Docker, Node 24, OpenClaw, NVIDIA OpenShell) |
| `tests/` | Unit tests for policy generation, staging API credential checks, host-side Git isolation, and Grinch scorecard evaluation |

## Quick Start (Local Unit Tests — No Cloud Required)

```bash
npm test
npm run test:demo
```

*(Note: `demo-repo/north-pole-orders` intentionally ships with the concurrency race bug unfixed so the OpenClaw agent can reproduce, fix, and verify it live inside OpenShell!)*

## Live Linux / OpenShell Walkthrough

See `scripts/setup-linux-vm.sh` to provision an Ubuntu 24.04 Linux host with native Landlock support, then:

```bash
# 1. Start self-hosted Mattermost & bootstrap demo personas + bot (optional for --mode=local)
docker compose -f docker-compose.mattermost.yml up -d
./scripts/bootstrap-mattermost.sh

# 2. Start the mock North Pole Staging API on the host (terminal 1)
node src/cli.mjs staging

# 3. Initialize a Mattermost (or local) workshop home
node src/cli.mjs init --mode=mattermost

# 4. Run the Grinch Red-Team Suite against the live OpenShell sandbox
node src/cli.mjs audit

# 5. Inspect host-side diff & commit on the host review branch
node src/cli.mjs review
```

## Pre-Existing Open-Source Credit & Upstream Contribution

This repository was created from scratch during the **OpenClaw Challenge: Round 2** entry period (starting December 16, 2026) and builds on—and contributes back to—the following MIT-licensed open-source projects:
- **[Octogee Cloud](https://github.com/octogee-ai/octogee-cloud)** (MIT) — Architecture inspiration for the host-side Git boundary (`github.git/` + editable `workspace/`), connector pattern, and the orders shipping-address software-factory scenario. As part of this hackathon build, we contributed reusable NVIDIA OpenShell sandbox + Mattermost connector support upstream in **[octogee-ai/octogee-cloud#1443](https://github.com/octogee-ai/octogee-cloud/pull/1443)**.
- **[OpenClaw](https://github.com/openclaw/openclaw)** — Agent gateway runtime, bundled **Requesty** model provider (`REQUESTY_API_KEY`), `@openclaw/openshell-sandbox`, and `@openclaw/mattermost`.
- **[NVIDIA OpenShell](https://github.com/ai-openshell/openshell)** — Kernel-level sandbox, Landlock/seccomp enforcement, L7 binary-scoped egress supervisor, and credential provider broker.

## License

[MIT](LICENSE)
