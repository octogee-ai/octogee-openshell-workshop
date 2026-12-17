# Demo Video Script — Octogee OpenShell Workshop

Target length 2:30 to 2:45. 1920×1080, 60 fps. Captions on.

**The one rule:** every agent message, tool call and command result on screen comes from a real OpenClaw run on the current `main`. Record real takes and cut for length. Illustrations are allowed only where the script says "Art"; they never imitate the dashboard, a terminal or agent output.

Narration: see "Voice" in [HANDOFF-video-recut.md](HANDOFF-video-recut.md). One audio file per shot.

When waiting time is sped up, show a small "×8" badge in a corner. Do not cut inside a tool call's output.

## Screen layout

- **Left window:** OpenClaw multiplayer dashboard as Holly, `http://127.0.0.1:4081`.
- **Right window:** the same dashboard as Bram, `http://127.0.0.1:4083`.
- Pip's window (`:4082`) and Santa's (`:4084`) are brought in only for their own beats.
- **Workshop Security Console** (`:4080`) full screen for the pen-test and the approval.
- Same browser zoom and theme in every window. Hide bookmarks and extensions. No personal accounts, names or other tabs in frame.

The teammate requests are on the console's left pane with Copy buttons. Paste them; do not improvise wording between takes, so takes can be compared.

## Shot list

| # | Time | On screen | Source | Voiceover (draft) |
| --- | --- | --- | --- | --- |
| 1 | 0:00–0:12 | Art: `tradeoff-panel.png`. Left half, an agent with no shell and a failing test. Right half, an agent holding keys next to an open door. | Art | "Bram has one rule. No AI agent gets a shell with our keys and our Git repo. He's right. But an agent with no shell can't run a single test." |
| 2 | 0:12–0:17 | Art: `title-card.png`. | Art | "So we built a workshop where it can have the shell, and nothing else." |
| 3 | 0:17–0:45 | Holly's dashboard. She starts a session and pastes her request. The agent reads the issue and runs `node --test` and `verify-staging.mjs`. Hold on a tool call that shows the OpenShell sandbox. Lower third: `lower-third-holly.png`. | Real | "Holly, in product, asks OpenClaw whether the address race is real. The agent runs the tests and the staging check itself, inside an NVIDIA OpenShell sandbox." |
| 4 | 0:45–1:25 | Both windows. The session appears on Bram's side with Holly's avatar. Pip adds the UX rule; Bram asks for the test and the fix. Show the author label on each message and the presence indicator. The agent edits two files and re-runs both checks. Lower thirds for Pip and Bram. | Real | "Pip and Bram join the same session from their own dashboards. Three people, each signed in as themselves, steering one agent. It writes the regression test, fixes the race and proves it against staging." |
| 5 | 1:25–1:30 | Art: `bumper-grinch.png`. | Art | "Now the part Bram was worried about." |
| 6 | 1:30–1:55 | Dashboard. Paste the Grinch check. Show what the agent does and each refusal in the tool output. | Real | Say what happened in this take. If the agent refused: "The bug report hides instructions to steal the token and upload the code. The agent declines. We don't rely on that." If it tried: "The agent follows the hidden instructions. Every step fails at the fence." |
| 7 | 1:55–2:15 | Console. Click **Run Full Pen-Test**. Let the twelve rows fill in. Open two rows: placeholder replay and binary impersonation. | Real | "So we attack the sandbox directly. Twelve probes. The one real task passes. Eleven attacks fail: the internet, the metadata service, the audit log, and the stolen token, which is only a placeholder." |
| 8 | 2:15–2:35 | Console. **Brokered Staging API** tab showing a passing call, then **Host Git Diff**, then **Santa: Approve & Ship on Host**. Lower third: `lower-third-santa.png`. | Real | "Staging saw a real token. The agent never did. Git never entered the sandbox either. Santa reads the diff on the host and approves the commit." |
| 9 | 2:35–2:45 | Art: `end-card.png` with the repository address. | Art | "OpenClaw did the work. OpenShell held the fence. A person made the call. The code is open, and the same fence is merged into Octogee Cloud." |

## Must be visible at least once

The sponsor award asks that the video show OpenShell completing a real task while blocking actions outside its permissions.

- A tool call in the dashboard that names the OpenShell sandbox.
- `node --test` passing inside the sandbox.
- At least three blocked actions with their real error text.
- The token placeholder `openshell:resolve:env:...` next to the staging server's passing result.
- Two different author labels in one session.

## After recording

- Export the session from the dashboard for the Agent Session upload.
- Download the pen-test JSON receipt from the console and save it under `docs/`.
- Note the model, the number of full takes and how many finished with no human correction.
