# OpenClaw Challenge: Round 2 — Verified Receipts Index

Permanent evidence index for **Octogee OpenShell Workshop** submitted to **[OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16)** (Main Track: 🧝 *Workshop Wonders*; Sponsor Side Quest: 🛡️ *North Pole Security: Best Implementation of NVIDIA OpenShell*).

## December 19 archive edit

[Film · 2:44](recut/dec19/Octogee-Workshop-Archive.mp4) · [Teaser · 27.5 s](recut/dec19/Octogee-Workshop-Teaser.mp4) · [Numbers and source notes](recut/dec19/README.md) · [Demo timing](recut/dec19/Demo-timestamps.md)

| Evidence | Source | What it supports |
| --- | --- | --- |
| December 16, 16:06 PST | [Original JSON](live-pentest-receipt-2026-12-16.json) | 1 job allowed, 11 restricted actions blocked, including the private audit request. The archived audit error field is truncated. |
| December 16, 16:19 PST | [Staging console](recut/dec19/01-Staging-denial.jpg) | A verified request passed. A placeholder was rejected. These are different events from the private log denial. |
| December 17, 11:16–11:17 PST | [Dashboards](recut/dec19/03-Dashboards.jpg) · [Staging JSON](recut/final/07-staging.json) | Three human messages, about 103 seconds, five passing tests and four passing staging checks. |
| December 17, 11:43–11:44 PST | [Release decision](recut/final/07-release.json) | One-time approval and host commit, no deployment. |

One completed fix conversation without corrective messages. Zero continuous full takes. No new security run, model response to a poisoned report or native Agent Session export. Keep the December 16 and 17 evidence separate.

## December 17 multiplayer recording

[Film · 2:42](recut/final/Octogee-Workshop.mp4) · [DEV cover video · 0:25](recut/final/Octogee-Banner.mp4) · [Take notes and timecodes](recut/README.md)

One successful multiplayer conversation, three planned messages, no corrective prompts. The release was recorded separately. OpenClaw 2026.12.14 (2b74bd8), OpenShell 0.1.9 and Requesty Claude Sonnet 5.5 ran on Ubuntu 24.04.5.

[Staging before and after](recut/final/07-staging.json) · [Release request](recut/final/approval.jpg) · [Native confirmation](recut/final/resolved.jpg) · [One-time approval and host commit](recut/final/07-release.json)

The December 17 film and cover linked below were published before this edit. The December 16 recording used an earlier build.

## 1. Official Challenge Submission & Eligibility
| Item | Status | Link / Reference |
| --- | --- | --- |
| **DEV.to `#openclawchallenge` Submission** | Published & verified (Cover Video + Elves/Octo/Santa diagram + inline full demo + 4 tags) | https://dev.to/ceckert/octogee-openshell-workshop-zero-key-multiplayer-software-factory-fenced-by-nvidia-openshell-o0g |
| **Mandatory NVIDIA OpenShell Feedback Survey** | Confirmed **"Survey completed"** on Dec 16, 2026 (Q3 = `10`, Q4 = `Yes — I agree to be contacted by NVIDIA`) | https://dev.to/survey/openshell-feedback-survey-9c7dbf60 |
| **Published cover • Dec 17** | 25 seconds | https://youtu.be/yfy1gvNiHpI |
| **Published film • Dec 17** | 2 minutes 42 seconds | https://youtu.be/sZMeloN2NjY |
| **GitHub Release `v0.1.0` (Archival MP4)** | Published (`Octogee-Workshop-v4.mp4`, 37 MB) | https://github.com/octogee-ai/octogee-openshell-workshop/releases/tag/v0.1.0 |

## 2. December 16 security and engineering evidence (Ubuntu 24.04, Linux 7.0 Landlock, OpenShell `0.1.9`, OpenClaw `2026.12.13`)
| Item | Evidence | Link |
| --- | --- | --- |
| **12-Probe Live Pen-Test Scorecard** | **12/12 controls held** (`1` legitimate `node --test` allowed + `11` live attacks blocked: secret scrape, stolen placeholder replay `HTTP 403`, GCE metadata SSRF `169.254.169.254`, lateral movement `:8065`/`:18789`, internet exfil `6 ms`, DNS exfil `198.18.0.4` RFC 2544 sinkhole, binary impersonation `curl` blocked in `4 ms`, L7 path escape `GET /v1/staging/events`, Landlock `/opt` & `/etc/shadow`, `uid=1000660000` / `CapEff=0` / `mount` denied, `.git` & symlink isolation) | [live-pentest-receipt-2026-12-16.json](live-pentest-receipt-2026-12-16.json) |
| **Live Brokered Staging Proof** | Inside OpenShell: `STAGING_API_TOKEN=openshell:resolve:env:v10182746488962724259_STAGING_API_TOKEN`; on host staging server: `HTTP 200` (`brokered-bearer-verified`) | [src/staging-server.mjs](../src/staging-server.mjs) |
| **Repository CI (GitHub Actions)** | Green (`npm run lint:syntax`, `npm test`, `npm run test:demo`) | https://github.com/octogee-ai/octogee-openshell-workshop/actions |

## 3. Upstream Open-Source Contributions & Follow-Up Roadmap
| Item | Status | Link |
| --- | --- | --- |
| **Upstream Octogee Cloud PR #1443 (MIT)** | **Merged into `main`** — Opt-in NVIDIA OpenShell sandbox & self-hosted Mattermost connectors (`deploy/connectors/openshell.mjs`, `mattermost.mjs`, `profile.mjs`, `openshell.Dockerfile`, `docs/openshell.md`; 31/31 CI checks green) | https://github.com/octogee-ai/octogee-cloud/pull/1443 |
| **Upstream Octogee Cloud PR #1458 (MIT)** | **Merged into `main`** — Opt-in NVIDIA OpenShell sandbox support in `vm-gateway-agent` (`openshell.go`, `types.go`, `plan.go`, `agent.go`, `openshell_test.go`; Landlock `hard_requirement`, `net/netip` metadata blocking, stale file pruning; 29/29 CI checks green) | https://github.com/octogee-ai/octogee-cloud/pull/1458 |
| **Upstream Octogee Cloud PR #1459 (MIT)** | **Merged into `main`** — Opt-in `openclaw openshell worker` key-less inference for standalone connectors (`deploy/connectors/openshell.mjs`, `profile.mjs`, `docs/openshell.md`; 29/29 CI checks green, 0 review defects) | https://github.com/octogee-ai/octogee-cloud/pull/1459 |
| **Upstream Octogee Cloud PR #1462 (MIT)** | **Merged into `main`** — Control-plane opt-in OpenShell VM runtime bundle rendering in `fleet-controller/go/` (intent fingerprinting, kill switch/allowlist, strict round-trip parity with `#1458`; 19/19 CI checks green) | https://github.com/octogee-ai/octogee-cloud/pull/1462 |
| **Upstream Octogee Cloud PR #1463 (MIT)** | **Merged into `main`** — Container-bridge `DOCKER-USER` metadata (`169.254.0.0/16`) & RFC1918 firewall hardening, distro-agnostic SHA-256-pinned OpenShell host setup, loopback-only `octo-openshell-gateway.service`, 4-layer `/etc/octogee/openshell-builder-policy.yaml`, and `JournalForwardedUnits` (21/21 CI checks green, 0 review defects) | https://github.com/octogee-ai/octogee-cloud/pull/1463 |
| **Upstream Octogee Cloud PR #1464 (MIT)** | **Merged into `main`** — Opt-in OpenShell policy convergence in `gateway/apply-gateway-class-policy.mjs` for Dedicated Builder VMs (`O_NOFOLLOW` atomic read) and Shared Gateways/Barn (`mode: "remote"`, `requireIsolatedWorkspace: true`, `autoProviders: false`, deterministic `ocw-<hash>` per-agent workspaces + declarative `--from` OS images; 29/29 CI checks green) | https://github.com/octogee-ai/octogee-cloud/pull/1464 |
| **Upstream Octogee Cloud PR #1465 (MIT)** | **Merged into `main`** — Bundles OpenClaw `2026.12.14` + `@openclaw/openshell-sandbox` + per-agent OpenShell overrides in the Gateway base image | https://github.com/octogee-ai/octogee-cloud/pull/1465 |
| **Upstream Octogee Cloud PR #1467 (MIT)** | **Merged into `main`** — Opt-in Shared Barn Helm chart values (`openshell.shared`), 4-layer read-only policy ConfigMap, strict `2000::/3` IPv6 CIDR guard, and scoped OpenShell egress `NetworkPolicy` (32/32 CI checks green) | https://github.com/octogee-ai/octogee-cloud/pull/1467 |
| **Upstream Octogee Cloud PR #1468 (MIT)** | **Merged into `main`** — Pins verified official NVIDIA OpenShell `v0.1.13` CLI (`x86_64`/`aarch64` musl) in `gateway/Dockerfile.base` + `verify-runtime-image.sh` and `x86_64` CLI/daemon digests in `desktop/image/customize.sh` (32/32 CI checks green, 0 review findings) | https://github.com/octogee-ai/octogee-cloud/pull/1468 |
| **Upstream Octogee Cloud PR #1469 (MIT)** | **Merged into `main`** — Automated `PT-1..PT-9` + 4-layer OpenShell Barn & Builder qualification harness (`tests/openshell-qualification/`, 74 Vitest cases, 29/29 CI checks green) | https://github.com/octogee-ai/octogee-cloud/pull/1469 |
| **Public Octogee Cloud Follow-Up Roadmap Issue** | **Open** — Tracks dedicated VM gateway rollout, 4-layer Shared Gateway (Barn) qualification, and multi-tenant remote OpenShell workspaces | https://github.com/octogee-ai/octogee-cloud/issues/1457 |
| **OpenClaw Multi-Tenant OpenShell Fork Branch** | **Pushed (`5ebea4ec7c9`, 108/108 Vitest + `tsgo` + `oxlint` green)** — Per-agent `workspace`/`--from`/`policy`/`providers` overrides + `SandboxRegistryEntry.backendMetadata` + fail-closed `requireIsolatedWorkspace` | https://github.com/ceckert/openclaw/tree/feat/openshell-per-agent-overrides |
| **Companion Engineering Blog Post** | **Published** (*Fencing the shell with NVIDIA OpenShell*, documenting both what works today and remaining limits) | https://octogee.com/ceckert/posts/fencing-the-shell-with-nvidia-openshell |
