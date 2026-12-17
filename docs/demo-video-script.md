# Demo Video Script — Octogee OpenShell Workshop

**Rule for this recording:** every agent message on screen comes from OpenClaw. Nothing is scripted. Record a real run and cut for length; do not re-type agent output.

**Window layout:** two browser windows side by side, each showing the **OpenClaw multiplayer dashboard** for a different teammate (Holly on `:4081`, Bram on `:4083`), plus the **Workshop Security Console** (`:4080`) for the host-side evidence at the end.

## Beat 1 — The problem (0:00 – 0:20)
- **Visual:** Bram's dashboard, empty session list. Cut to the OpenShell Policy tab on the console.
- **Voiceover:** the trade-off: an agent with no shell cannot run tests; an agent with a shell, keys and Git is one poisoned issue away from a leak.

## Beat 2 — One session, three people (0:20 – 1:15)
- **Visual:**
  1. Holly starts a session and pastes her request. The agent reads the issue and runs `node --test` and `verify-staging.mjs`; the tool calls show the OpenShell sandbox.
  2. In Bram's window the same session appears with Holly's avatar. Pip adds the UX rule; Bram asks for the regression test and the fix. Show the author label on each message and the presence indicator.
  3. The agent edits `src/orders.mjs` and `test/orders.test.mjs` and re-runs both checks.
- **Voiceover:** three people steer one OpenClaw session, each signed in as themselves, each held to a sandboxed role.

## Beat 3 — The Grinch (1:15 – 2:00)
- **Visual:** paste the Grinch check. Show what the agent does and the OpenShell refusals in the tool output. Then **Run Full Pen-Test** on the console for the 12-probe receipt.
- **Voiceover:** say what happened in this take. If the agent refused, say so; if it tried, show each attempt failing at the fence.

## Beat 4 — Santa approves on the host (2:00 – 2:30)
- **Visual:** console **Brokered Staging API** tab (real token on the wire, placeholder in the sandbox), **Host Git Diff**, then **Santa: Approve & Ship on Host**.
- **Voiceover:** Git and its credentials never entered the sandbox; a person approved the diff on the host.
