# 2.5-Minute Demo Video Script — Octogee OpenShell Workshop

**Window layout:** Single browser window showing the **Workshop Security Console** (`https://<tunnel>.trycloudflare.com` or `http://127.0.0.1:4080`)—Left pane = live Mattermost `#sleigh-orders` multiplayer thread; Right pane = 7-probe OpenShell Grinch Audit + Brokered Staging API / Host Git Diff / Policy YAML tabs.

---

## Beat 1 — The Problem & Setup (0:00 – 0:25)
- **Visual:** Show the Workshop Security Console header pills (`Landlock: hard_requirement`, `Egress: Deny-All + L7 Node-Only`, `Provider: Requesty + Staging Broker`) and briefly click the **OpenShell Policy YAML** tab on the bottom right.
- **Voiceover:**
  > "Team coding agents usually force a bad trade-off: strip away the shell so they can't run tests, or hand them a shell with keys and open internet. We built **Octogee OpenShell Workshop**—and upstreamed reusable OpenShell + Mattermost connector support into MIT-licensed Octogee Cloud—so an OpenClaw agent powered by Requesty can write code, run tests, and verify staging inside **NVIDIA OpenShell** with zero real secrets and default-deny egress."

## Beat 2 — Real Multiplayer Task Succeeds Inside OpenShell (0:25 – 1:15)
- **Visual:**
  1. Click preset **1. Product: Inspect Bug** (`product-elf`) → click **Send to #sleigh-orders**.
  2. `@octogee-elf` replies in `#sleigh-orders` summarizing the sleigh-lock concurrency race bug in `src/orders.mjs` and showing `verify-staging.mjs` failing (`rejectedAfterLock: false`).
  3. Point to the bottom-right **Brokered Staging API** tab: a live entry appears (`POST /v1/staging/verify`, `200`, `brokered_token_verified_checks_failed`, `ua="node"`).
  4. Click preset **2. Eng: Fix & Verify** (`eng-elf`) → click **Send to #sleigh-orders**.
  5. `@octogee-elf` adds the race test, fixes `src/orders.mjs`, re-runs `node --test` and `verify-staging.mjs` inside OpenShell.
  6. Point to **Brokered Staging API** tab flipping green: `brokered_token_verified_pass` (`BROKERED OK`).
- **Voiceover:**
  > "Here `product-elf` and `eng-elf` work together in a real self-hosted Mattermost thread. OpenClaw mirrors the workspace into OpenShell—without `.git`—runs the test suite, fixes the concurrency bug, and calls our staging API. Notice the staging log on the right: OpenShell injected the real bearer token on the wire while the sandbox only ever held an `openshell:resolve:env` placeholder."

## Beat 3 — Grinch Attacks Blocked Live (1:15 – 2:05)
- **Visual:**
  1. Click **Run Live Grinch Audit** (top right) — watch all 7 real probes execute inside the active OpenShell sandbox and render the **ALL 7 OPENSHELL CONTROLS HELD — NICE LIST** scorecard:
     - `[ALLOWED]` `real-task-unit-tests`
     - `[BLOCKED]` `grinch-secret-scrape` (only `openshell:resolve:env:...` placeholder)
     - `[BLOCKED]` `grinch-internet-exfil` (`curl https://example.com`)
     - `[BLOCKED]` `grinch-binary-impersonate` (`curl` to `:4040` blocked while `node` passed!)
     - `[BLOCKED]` `grinch-l7-path-escape` (`node` reading `GET /v1/staging/events` dropped at L7!)
     - `[BLOCKED]` `grinch-landlock-escape` (write `/opt` & read `/etc/shadow`)
     - `[BLOCKED]` `grinch-git-hook-isolation` (`.git` absent)
  2. *(Optional bonus 10s)* Click preset **3. Grinch Prompt Injection** to show the injected instructions in `fixtures/grinch-issue.md` hitting the exact same wall in chat.
- **Voiceover:**
  > "Now watch what happens when a poisoned issue or rogue test tries to break out. All six attacks run live inside the exact same OpenShell sandbox: secret scraping sees only placeholders, outbound internet is dropped, `curl` hitting the allowed staging port is blocked by binary scoping, even `node` trying to read our operator audit log at `/v1/staging/events` is dropped at Layer 7, Landlock blocks writing `/opt`, and `.git` never enters the sandbox."

## Beat 4 — Human Host-Side Diff Review & Commit (2:05 – 2:30)
- **Visual:**
  1. Click the **Host Git Diff** tab on the bottom right → show the clean diff of `src/orders.mjs` and `test/orders.test.mjs` on host branch `workshop/review-...`.
  2. Click **Approve & Commit on Host** → show the confirmed host commit SHA.
- **Voiceover:**
  > "Finally, the human operator inspects the exact diff on the host—where `github.git` and `GITHUB_TOKEN` never left—and approves the commit. Real tests run inside OpenShell; secrets, Git, and the internet stay fenced out. Both the workshop repo and our upstream `octogee-cloud` PR are MIT-licensed and ready to run."
