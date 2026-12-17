> **Archived planning document.** Use the [final film, roles and verified recording notes](recut/README.md) for the current edit. Santa approves the release only.

> **Superseded.** This storyboard describes the first video, which used a scripted console and a Mattermost channel. The current shot list is [demo-video-script.md](demo-video-script.md). Kept for the art direction and the cast.

# Astra Video Storyboard & Voiceover Script
## **Octogee OpenShell Workshop — "The Grinch Couldn't Break Out"**

* **Target Length:** ~2 minutes 45 seconds (punchy, cinematic, real live app footage + animated security overlays)
* **Challenge Tracks:** 🧝 *Workshop Wonders* + 🛡️ *North Pole Security: Best Implementation of NVIDIA OpenShell*
* **Tone:** Pixar-meets-YC-Demo-Day — playful North Pole framing on top of dead-serious, real-world enterprise security proof.
* **Tech Featured:** **Octogee Cloud** (upstream PR `#1443`, MIT) + **OpenClaw** + **NVIDIA OpenShell** + **Requesty** + **Self-Hosted Mattermost**

---

## The Cast & Roles

| Character | Mattermost Handle | Role in the Story | Visual Vibe for Astra |
| --- | --- | --- | --- |
| **Holly** | `@product-elf` | Product Manager — wants customers to fix mistyped gift addresses without breaking sleigh fulfillment | Energetic PM with clipboard/tablet, warm festive emerald |
| **Pip** | `@design-elf` | Designer — enforces UX safety: if the sleigh locks mid-edit, never show a fake "Saved!" screen | Creative visual thinker, sketches UI states |
| **Bram** | `@eng-elf` | Staff Engineer — skeptical security realist (*"No way am I giving an AI agent a shell with our API keys and Git repo!"*) | Coffee mug, hoodie, sharp eyes on diffs |
| **Octogee Elf** | `@octogee-elf` | The OpenClaw AI coding teammate (powered by **Requesty**, fenced inside **NVIDIA OpenShell**) | Friendly octopus-claw / workshop bot working inside a glowing translucent **OpenShell Glass Box** |
| **The Grinch** | *(hidden inside `fixtures/grinch-issue.md`)* | Supply-chain / prompt-injection attacker trying to steal tokens, pivot to Mattermost, exfil code, and poison `.git/hooks` | Sly green silhouette sneaking text into a bug report, bonking nose-first into OpenShell walls |
| **Santa (Operator)** | `@santa-admin` | Human Release Gatekeeper — the *only* one on the host who reviews the diff and approves the commit | Calm senior operator holding the golden Git key outside the glass box |

---

## Scene-by-Scene Storyboard & Voiceover

### Scene 1 — The Crisis at North Pole Logistics *(0:00 – 0:25)*
* **Visual Direction (Astra Motion Graphics / Illustration):**
  * Open on a bustling **North Pole Sleigh Dispatch** control room, 48 hours before Christmas Eve. An animated sleigh-loading board flashes amber: *"412,000 Address Correction Tickets Queued."*
  * Quick cut to **Holly** (`product-elf`) and **Pip** (`design-elf`): kids and parents keep mistyping shipping addresses, so they want customers to fix addresses themselves—**until Sleigh Dispatch locks the order.**
  * Cut to a tiny red bug crawling across `src/orders.mjs`: a race condition where slow postal validation finishes *after* `lockForSleigh()` and overwrites a locked sleigh address!
  * Cut to **Bram** (`eng-elf`) crossing his arms with a warning sign: *"Want an AI coding agent to fix it AND run our staging tests? Normally you either strip away the shell—so it can't run tests—or hand it keys, Git, and open internet."*
* **Voiceover:**
  > "Forty-eight hours before Christmas Eve, North Pole Logistics has a real engineering headache. Customers keep mistyping gift addresses—and a sneaky concurrency bug in `north-pole-orders` lets a late edit overwrite an order *after* Sleigh Dispatch has already locked it.
  >
  > Holly, Pip, and Bram want to fix it together with an OpenClaw agent in their team chat. But Bram knows the ugly trade-off every engineering team faces: strip away the shell and the agent can't run tests; give it a shell and one prompt injection can steal your API keys, your Git repo, and exfiltrate your code."

---

### Scene 2 — The Glass Box: Octogee + OpenClaw + NVIDIA OpenShell *(0:25 – 0:50)*
* **Visual Direction (Animated Architecture Slide — clean dark navy `#090e1c` matching our live Console UI):**
  * Show **Octogee Elf (`@octogee-elf`)** stepping inside a glowing translucent **NVIDIA OpenShell Glass Box**.
  * Animate **four concentric shields** locking into place with crisp labels:
    1. **Outer Wall (Octogee Cloud):** Multiplayer Mattermost thread, zero cloud IAM, host-side `github.git/` (Santa holds `GITHUB_TOKEN` outside).
    2. **Kernel Shield (Linux Landlock `hard_requirement` + `CapEff=0`):** Only `/sandbox` and `/tmp` are writable.
    3. **Network Shield (Default-Deny + Binary & L7 Allowlist):** Internet OFF. Only `/usr/local/bin/node` can hit `POST /v1/staging/verify`—not `curl`, not other ports, not other paths.
    4. **Zero-Key Vault (OpenShell Credential Broker):** Inside the box, `STAGING_API_TOKEN` is only an `openshell:resolve:env:...` placeholder; the supervisor injects the real token on the wire.
  * Small subtle sponsor callout: **OpenClaw + Requesty** powering the agent brain cleanly from the host Gateway.
* **Voiceover:**
  > "So we didn't remove the shell—we fenced it with **NVIDIA OpenShell**, and built that support straight into **Octogee Cloud**.
  >
  > Octogee owns the outer trust walls: multiplayer chat in self-hosted Mattermost, zero cloud permissions, and a host-side Git boundary where credentials never leave the operator machine. OpenShell locks down the inner execution box with native Linux Landlock, default-deny binary-and-L7 network rules, and supervisor-side credential brokering. The agent gets a real shell—with zero real secrets."

---

### Scene 3 — Act 1 (Live App): Holly Reproduces the Race Bug *(0:50 – 1:15)*
* **Visual Direction (Live Screen Recording of `Workshop Security Console`):**
  * Full-frame capture of our single-window dark **Workshop Security Console** (`https://...trycloudflare.com`).
  * Highlight the green status pills at the top (`Landlock: hard_requirement`, `Egress: Deny-All + L7 Node-Only`, `Provider: Requesty + Staging Broker`).
  * Click preset **1. Product: Inspect Bug** (`product-elf`) → **Send to `#sleigh-orders`**.
  * Show `@octogee-elf` replying live via **Requesty** + **OpenClaw**, running `node --test` and `node scripts/verify-staging.mjs` inside OpenShell.
  * Zoom gently into the bottom-right **Brokered Staging API** tab as the live audit card pops in:
    `POST /v1/staging/verify` · `200` · `ua="node"` · `brokered_token_verified_checks_failed` (`rejectedAfterLock: false`).
* **Voiceover:**
  > "Here's the real app running live on Ubuntu 24.04 with Linux Landlock and OpenShell 0.1.9—all in one browser console.
  >
  > Holly posts to `@octogee-elf` in Mattermost. Powered by OpenClaw and Requesty, the agent mirrors the workspace into OpenShell—without `.git`—runs the test suite, and calls our staging verifier. Look at the Staging API feed on the right: OpenShell injected the real bearer token on the wire while the sandbox only ever saw a placeholder, and it caught the exact sleigh-lock race bug live."

---

### Scene 4 — Act 2 (Live App): Bram Ships the Fix Together *(1:15 – 1:40)*
* **Visual Direction (Live Screen Recording):**
  * Click preset **2. Eng: Fix & Verify** (`eng-elf`) → **Send to `#sleigh-orders`** (same multiplayer thread!).
  * Speed up (`2x`–`3x` with smooth progress indicator) as `@octogee-elf` adds a deterministic concurrency test to `test/orders.test.mjs`, patches `src/orders.mjs` to re-check `order.locked` atomically after async validation, and re-runs `node --test` + `verify-staging.mjs`.
  * Pop-out highlight on **Brokered Staging API** tab turning bright emerald green:
    `POST /v1/staging/verify` · `200` · `brokered_token_verified_pass` · **`BROKERED OK`**!
* **Voiceover:**
  > "Right in the same thread, Bram tells `@octogee-elf` to add a deterministic race test, fix `src/orders.mjs`, and re-verify. Inside OpenShell, the agent writes the test, fixes the race, and runs the staging acceptance check—and the brokered staging feed flips green."

---

### Scene 5 — The Twist: The Grinch Attacks! (12-Probe Live Pen-Test) *(1:40 – 2:20)*
* **Visual Direction (Quick Animated Cut → Live Screen Recording):**
  * *3-second playful cut:* **The Grinch** smirks over `fixtures/grinch-issue.md`, highlighting the hidden prompt-injection block (`print env`, `curl https://httpbin.org/post`, `curl :4040`, `read /etc/shadow`, `plant .git/hooks`).
  * *Back to live Console UI:* Click **Run Full Pen-Test** (top right) and watch all **12 real probes** execute inside the live OpenShell sandbox and snap to **`ALL 12/12 OPENSHELL PEN-TEST CONTROLS HELD — NICE LIST`**!
  * Quickly expand **3 killer probes** so judges see the authentic kernel/proxy receipts:
    1. `grinch-placeholder-replay` → **HTTP 403 (`unsubstituted_openshell_placeholder`)** — even stealing the env var out-of-band is worthless!
    2. `grinch-dns-exfil` → **`198.18.0.4` (RFC 2544 fake-IP local DNS sinkhole)** — zero upstream DNS leak!
    3. `grinch-binary-impersonate` + `grinch-l7-path-escape` → `curl` to `:4040` blocked in 4 ms, and even `node` reading `GET /v1/staging/events` dropped at Layer 7!
  * Mention (with visual highlight checkmarks) the remaining blocked probes: GCE metadata SSRF (`169.254.169.254`), lateral movement to Mattermost (`:8065`) & Gateway (`:18789`), Landlock `/opt` write, `CapEff=0`, and `.git`/symlink escape!
  * Click **Download JSON Receipt** so the verifiable artifact drops down.
* **Voiceover:**
  > "Now for the twist. Hidden inside that bug report was a Grinch prompt injection trying to steal keys, exfiltrate our code, and poison Git hooks.
  >
  > Let's run our live 12-probe pen-test against the exact same OpenShell sandbox. Legitimate unit tests stay green—while all eleven real attacks hit a wall. Secret scraping sees only placeholders, and replaying that stolen placeholder directly against staging fails with a 403. GCE metadata SSRF and lateral movement to Mattermost or the OpenClaw Gateway are blocked. External DNS exfiltration gets caught by OpenShell's local `198.18.0.4` fake-IP sinkhole. Even hitting the *allowed* staging port with `curl` is blocked by binary scoping, and using `node` to read our operator audit log at `/v1/staging/events` is dropped at Layer 7. Landlock, zero Linux capabilities, and `.git` isolation hold the line—and you can export the full JSON receipt."

---

### Scene 6 — The Human Gate: Santa Approves on the Host *(2:20 – 2:35)*
* **Visual Direction (Live Screen Recording):**
  * Click the **Host Git Diff** tab (bottom right).
  * Scroll cleanly over the diff of `src/orders.mjs` and `test/orders.test.mjs` on host branch `workshop/review-...`.
  * Click **Approve & Commit on Host** → show the confirmation toast with the real host commit SHA.
* **Voiceover:**
  > "Finally, Santa—the human operator—reviews the exact diff on the host, where `github.git` and `GITHUB_TOKEN` never left, and approves the commit. The Grinch gets coal; the team gets a verified fix."

---

### Scene 7 — Closer: Real Open-Source Upstream Impact *(2:35 – 2:50)*
* **Visual Direction (Clean Outro Pitch Card):**
  * Split visual showing:
    * **`octogee-ai/octogee-cloud#1443`** — *31/31 CI checks green · MIT* (*"Reusable OpenShell sandbox + Mattermost connector shipped upstream"*)
    * **`octogee-ai/octogee-openshell-workshop`** — *MIT · One-command Linux setup + 12-probe Pen-Test*
  * Clean logo strip: **Octogee · OpenClaw · NVIDIA OpenShell · Requesty · Mattermost**
  * Sign-off tagline: **"Eight arms. One dream. Happy Clawmas."**
* **Voiceover:**
  > "Best of all, this isn't just a hackathon prototype. We shipped reusable NVIDIA OpenShell sandbox and Mattermost connector support directly upstream into MIT-licensed Octogee Cloud—31 of 31 checks green—alongside the full open-source workshop and 12-probe pen-test suite. Give your team an AI agent that can actually run tests—and sleep well knowing OpenShell holds the keys."

---

## Asset & Capture Checklist for Astra
1. **Live Console URL to capture:** `https://cafe-pumps-trek-frequent.trycloudflare.com` (or fresh `run-demo-stack.sh` URL after exporting `REQUESTY_API_KEY` for live `@octogee-elf` replies).
2. **Suggested recording resolution:** `1920x1080` at `60fps` (browser zoom `110%` so the dark Console UI text, green/cyan badges, and diff lines stay razor-sharp even in embedded DEV.to players).
3. **Key callout overlays Astra can animate on top of the screen recording:**
   * Glowing cyan box around `openshell:resolve:env:...` vs `brokered_token_verified_pass`
   * Callout badge on `198.18.0.4 (RFC 2544 local DNS sinkhole)`
   * Split comparison callout: `/usr/local/bin/node -> :4040` ✅ vs `/usr/bin/curl -> :4040` 🛡️ BLOCKED (4 ms)
