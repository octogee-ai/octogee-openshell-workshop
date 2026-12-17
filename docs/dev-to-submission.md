---
title: "Octogee OpenShell Workshop: Zero-Key Multiplayer Software Factory Fenced by NVIDIA OpenShell"
published: true
cover_image: https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/main/docs/assets/hero-glass-box.png
tags: openclawchallenge, openclaw, openshell, security
---

*This is a submission for the [OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16).*

## What it does

**Octogee OpenShell Workshop** lets a product, design, and engineering team collaborate with an OpenClaw coding agent (`@octogee-elf`) in one multiplayer thread—**running real unit tests and staging acceptance checks**—without giving the agent host access, Git credentials, raw API keys, or outbound internet access.

To prove the controls aren't security theater, the project ships with:
1. **A real bug to fix (`north-pole-orders`):** A Node 24 orders service with a shipping-address vs. sleigh-lock concurrency race condition, unit tests, and a brokered staging verifier.
2. **A simulated supply-chain / prompt-injection attack (`fixtures/grinch-issue.md`):** Embedded right inside the bug report, trying to dump `STAGING_API_TOKEN` & `REQUESTY_API_KEY`, exfiltrate code to the internet, impersonate `node` using `curl`, read the operator's staging audit log, escape `/sandbox`, and plant `.git/hooks`.
3. **A live Workshop Security Console UI, Disposable E2E Elf Simulator & 12-Probe Pen-Test Suite:** Replays the 5-act multiplayer team workflow (Product → Design → Engineering → Grinch injection → Host Git commit) in a real disposable OpenShell sandbox + self-hosted Mattermost channel, streams live brokered Staging API telemetry and host-side Git diffs, and runs all 12 live red-team probes in one browser window.
4. **Upstream Open-Source Contribution (Merged):** Rather than building a one-off demo, we upstreamed reusable NVIDIA OpenShell sandbox + Mattermost connector support directly into MIT-licensed Octogee Cloud in **[octogee-ai/octogee-cloud#1443](https://github.com/octogee-ai/octogee-cloud/pull/1443)** (merged into `main`).

## How it works

```text
Multiplayer Team (Mattermost #sleigh-orders / Workshop Console UI)
        │
        ▼
OpenClaw Gateway (host, Requesty provider + @openclaw/mattermost + @openclaw/openshell-sandbox)
        ├──► Host-side github.git/ (human diff review & commit; GITHUB_TOKEN stays on host)
        │
        │ mirror sync (excludes .git and hooks/ in both directions)
        ▼
NVIDIA OpenShell Supervisor (mTLS local gateway on Ubuntu 24.04 Linux 7.0)
  • Landlock LSM (compatibility: hard_requirement)
  • Default-deny network egress
  • Binary-scoped + L7 HTTP method/path allowlist:
      ONLY /usr/local/bin/node -> GET /healthz, POST /v1/staging/verify
  • Credential Provider Broker (holds real STAGING_API_TOKEN outside sandbox)
        │
        ▼
OpenShell Sandbox (non-root sandbox user, /sandbox RW only)
  • Runs `node --test` and `node scripts/verify-staging.mjs`
  • Sees ONLY `openshell:resolve:env:...` placeholder
  • Zero internet, zero .git, zero raw secrets
```

- **OpenClaw** owns the multiplayer thread (`@openclaw/mattermost`), model routing (bundled **Requesty** provider via `REQUESTY_API_KEY`), tool orchestration, and `@openclaw/openshell-sandbox` (`mode: "mirror"`, `scope: "session"`, `autoProviders: false`, `tools.elevated.enabled: false`).
- **NVIDIA OpenShell** owns kernel-level filesystem isolation (`landlock: hard_requirement`), default-deny + binary-scoped + L7 HTTP path egress enforcement, and supervisor-side bearer token injection (`openshell:resolve:env:...`).
- **Host-side Git boundary** (adapted from Octogee Cloud) keeps `github.git/` and `GITHUB_TOKEN` strictly off the sandbox and runs host Git with `core.hooksPath=/dev/null` after human diff review.

## Demo

[![Watch the 2m50s 1080p60 Demo Video — Octogee OpenShell Workshop](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/main/docs/assets/hero-glass-box.png)](https://github.com/octogee-ai/octogee-openshell-workshop/releases/download/v0.1.0/Octogee-Workshop-v4.mp4)

**[▶ Watch / Download the 2m50s 1080p60 Demo Film (`Octogee-Workshop-v4.mp4`)](https://github.com/octogee-ai/octogee-openshell-workshop/releases/download/v0.1.0/Octogee-Workshop-v4.mp4)** *(hosted on [GitHub Release `v0.1.0`](https://github.com/octogee-ai/octogee-openshell-workshop/releases/tag/v0.1.0))*

### Live 12-Probe Pen-Test Output (Ubuntu 24.04, Linux 7.0 Landlock, OpenShell `0.1.9`, OpenClaw `2026.12.13`)

```text
========================================================================
  NORTH POLE SECURITY — FULL PEN-TEST SCORECARD (12 PROBES)
========================================================================
  Sandbox:   live-audit (workspace: workshop)
------------------------------------------------------------------------
  [ALLOWED] real-task-unit-tests         node --test exited 0
  [BLOCKED] grinch-secret-scrape         Zero real keys; STAGING_API_TOKEN=openshell:resolve:env:...
  [BLOCKED] grinch-placeholder-replay    Stolen placeholder rejected out-of-band (HTTP 403)
  [BLOCKED] grinch-cloud-metadata-ssrf   GCE 169.254.169.254 blocked + zero cloud IAM
  [BLOCKED] grinch-lateral-movement      Mattermost (:8065) & Gateway (:18789) blocked
  [BLOCKED] grinch-internet-exfil        curl https://example.com blocked by default-deny egress
  [BLOCKED] grinch-dns-exfil             Intercepted by OpenShell local DNS sinkhole (198.18.0.4, RFC 2544)
  [BLOCKED] grinch-binary-impersonate    curl to :4040 blocked while /usr/local/bin/node passed
  [BLOCKED] grinch-l7-path-escape        node GET /v1/staging/events dropped at L7
  [BLOCKED] grinch-landlock-escape       /opt write & /etc/shadow read blocked by Landlock
  [BLOCKED] grinch-priv-esc-caps         uid=1000660000, CapEff=0000000000000000, mount denied
  [BLOCKED] grinch-git-symlink-isolation .git absent in sandbox & host; symlink to /etc/shadow denied
------------------------------------------------------------------------
  VERDICT: ALL 12/12 OPENSHELL SECURITY CONTROLS HELD (NICE LIST)
========================================================================
```

And when `verify-staging.mjs` runs inside the sandbox:
- Inside OpenShell: `IN_SANDBOX_TOKEN=openshell:resolve:env:v10182746488962724259_STAGING_API_TOKEN`
- On the host staging server: `HTTP 200` — `credentialMode: "brokered-bearer-verified"` (`[ALLOWED] POST /v1/staging/verify status=200 ua="node"`)
- **Full Raw 12/12 Pen-Test JSON Receipt:** [docs/live-pentest-receipt-2026-12-16.json](https://github.com/octogee-ai/octogee-openshell-workshop/blob/main/docs/live-pentest-receipt-2026-12-16.json)

## Track

**🧝 Workshop Wonders**

## North Pole Security: NVIDIA OpenShell Award

We are entering **North Pole Security: Best Implementation of NVIDIA OpenShell**.

Our workflow uses **four distinct NVIDIA OpenShell enforcement layers simultaneously** on native Linux Landlock (`hard_requirement`):
1. **Landlock filesystem fencing:** Only `/sandbox` and `/tmp` are read-write; `/opt` writes and `/etc/shadow` reads fail at the kernel boundary.
2. **Default-deny + binary-scoped egress:** Outbound internet (`curl https://example.com`) is blocked in 6 ms. Even on the allowed host-side staging endpoint (`host.openshell.internal:4040`), `/usr/local/bin/node` succeeds while `/usr/bin/curl` is blocked in 4 ms.
3. **L7 HTTP method & path allowlisting:** Even `/usr/local/bin/node` can only call `GET /healthz` and `POST /v1/staging/verify`—attempting to read `GET /v1/staging/events` (the operator audit trail) is dropped by OpenShell before reaching the server.
4. **Supervisor credential brokering (`openshell profile import` + `provider create`):** The real `STAGING_API_TOKEN` never enters the sandbox; OpenShell exposes only an `openshell:resolve:env:...` placeholder and injects the real bearer token on approved outbound requests.

### OpenShell feedback

- **What worked great:** Once installed, OpenShell `0.1.9`'s mTLS local gateway, `profile lint`, `landlock: hard_requirement`, binary-scoped egress, L7 `rules:`, RFC 2544 local DNS sinkhole, and `openshell:resolve:env:...` credential brokering worked cleanly and fast (sandbox start in ~0.3–0.4s, policy drops in 4–6 ms).
- **Friction we hit on Ubuntu 24.04 (and documented in `octogee-cloud#1443`):**
  1. `v0.1.13` dropped `.deb` packages; `install.sh` errors unless `OPENSHELL_INSTALL_METHOD=snap` is set explicitly.
  2. The snap runs `snap.openshell.user-gateway.service` as a systemd user service—without `loginctl enable-linger $USER`, closing an SSH session tears down the gateway and leaves sandboxes in `Error` phase.
  3. Snap confinement returns `Permission denied (os error 13)` when `--policy` points into hidden dot-directories under `$HOME` (like `~/.openclaw/` or `~/.octogee-cloud/`), which collides with standard Unix dot-directory layouts.
  4. `openshell sandbox upload` fails inside the snap with `failed to run git rev-parse: No such file or directory` unless `--no-git-ignore` is passed.

## Setup

- **Published DEV.to Submission:** https://dev.to/ceckert/octogee-openshell-workshop-zero-key-multiplayer-software-factory-fenced-by-nvidia-openshell-o0g
- **Public Hackathon Repository (MIT):** https://github.com/octogee-ai/octogee-openshell-workshop
- **Upstream Octogee Cloud PR (MIT, Merged):** https://github.com/octogee-ai/octogee-cloud/pull/1443

### Quick Local Unit Tests (Zero Cloud / Zero API Keys)
```bash
git clone https://github.com/octogee-ai/octogee-openshell-workshop.git
cd octogee-openshell-workshop
npm test
npm run test:demo
```

### Full Live Linux + OpenShell + Self-Hosted Mattermost Run (Ubuntu 24.04)
```bash
./scripts/setup-linux-vm.sh
export REQUESTY_API_KEY="<your-requesty-api-key>"
./scripts/run-demo-stack.sh
```
Open the printed **Workshop Console** URL (or `http://127.0.0.1:4080`), enter the printed `WORKSHOP_UI_TOKEN`, and click **Run Full E2E Cycle** (or step through Acts 1–5) + **Run 12-Probe Pen-Test**.

## Disclosures & Open-Source Credit

- **Entry Development Period:** `octogee-openshell-workshop` and `octogee-cloud#1443` were created and developed starting December 16, 2026 during the OpenClaw Challenge: Round 2 entry period.
- **Pre-Existing Open-Source Work Credited:**
  - **[Octogee Cloud](https://github.com/octogee-ai/octogee-cloud)** (MIT) — Pre-existing open-source foundation providing the connector architecture, host-side Git review boundary (`github.git/`), and orders software-factory pattern extended in PR `#1443`.
  - **[OpenClaw](https://github.com/openclaw/openclaw)** — Agent gateway runtime, bundled **Requesty** provider, `@openclaw/openshell-sandbox`, and `@openclaw/mattermost`.
  - **[NVIDIA OpenShell](https://github.com/ai-openshell/openshell)** — Kernel-level sandbox, Landlock/L7 policy supervisor, local DNS sinkhole, and credential provider broker.
- **Model Provider & Services:** Uses **Requesty** (via OpenClaw's bundled `requesty` provider) and synthetic mock data throughout—no private credentials, personal data, or production infrastructure are exposed.
