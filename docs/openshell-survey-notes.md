# Mandatory NVIDIA OpenShell Feedback Survey — Ready-to-Paste Answers

**Survey Link (MUST submit before Wednesday, December 23, 2026 at 11:59 PM PST for NVIDIA DGX Spark eligibility):**
https://dev.to/survey/openshell-feedback-survey-9c7dbf60

Use these verified, firsthand engineering notes from our Ubuntu 24.04 (`7.0.0-1021-gcp`, OpenShell `0.1.9`, OpenClaw `2026.12.13`) build:

---

### What worked great
- **Fast, deterministic kernel + L7 enforcement:** Native Linux Landlock (`compatibility: hard_requirement`), non-root `uid=1000660000` with `CapEff=0000000000000000`, default-deny egress, binary-scoped allowlists (`/usr/local/bin/node` allowed while `/usr/bin/curl` to the exact same host:port was blocked in 4 ms), and L7 HTTP method/path `rules:` (`POST /v1/staging/verify` allowed while `GET /v1/staging/events` was dropped before hitting our server) all worked cleanly on first run.
- **Supervisor credential brokering (`openshell:resolve:env:...`):** Importing a custom `category: other` provider profile (`openshell profile lint` / `import` / `provider create`) gave us genuine zero-key execution inside the sandbox; replaying the placeholder out-of-band failed with `HTTP 403`.
- **Local RFC 2544 DNS sinkhole (`198.18.0.0/15`):** Unapproved external DNS lookups resolved to `198.18.0.4` locally instead of leaking DNS queries upstream.
- **Sandbox startup speed:** Custom Node 24 image sandboxes allocated and booted in 0.3–0.4s.

### Friction / concrete improvements we'd love to see
1. **Ubuntu `.deb` installer error on `v0.1.13`:** Running the default `install.sh` on Ubuntu 24.04 failed with *"v0.1.13 publishes no Debian package for amd64"* until we explicitly passed `OPENSHELL_INSTALL_METHOD=snap` (or installed the signed snap directly). Auto-falling back to snap or documenting `sudo snap install openshell` prominently would save newcomers time.
2. **Systemd user lingering on headless Linux VMs:** The snap installs `snap.openshell.user-gateway.service` as a user unit; without `sudo loginctl enable-linger "$USER"`, disconnecting SSH tears down the gateway and transitions active sandboxes into `Error` phase.
3. **Ubuntu snap confinement blocks hidden dot-directories under `$HOME`:** Passing `--policy ~/.something/policy.yaml` fails with `Permission denied (os error 13)`, which clashes with standard Unix tools (`~/.openclaw/`, `~/.octogee-cloud/`). A clearer error message or XDG/non-hidden recommendation in the CLI hint would help immediately.
4. **`openshell sandbox upload` inside the snap:** Fails with `failed to run git rev-parse: No such file or directory` when `git` isn't exposed inside the snap unless `--no-git-ignore` is passed.

### Upstream open-source work we shipped
- **Octogee Cloud PR (MIT):** https://github.com/octogee-ai/octogee-cloud/pull/1443
- **Hackathon Workshop & 12-Probe Pen-Test (MIT):** https://github.com/octogee-ai/octogee-openshell-workshop
