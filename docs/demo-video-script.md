> **Archived planning document.** Use the [final film, roles and verified recording notes](recut/README.md) for the current edit. Santa approves the release only.

# Demo Video Script — Octogee OpenShell Workshop

Target length 2:30 to 2:45. 1920×1080, 60 fps. Captions on.

**The one rule:** every agent message, tool call and command result on screen comes from a real OpenClaw run on the current `main`. Record real takes and cut for length. Illustrations are allowed only where the script says "Art"; they never imitate the dashboard, a terminal or agent output.

When waiting time is sped up, show a small "×8" badge in a corner. Do not cut inside a tool call's output.

## How the narration should sound

The first video's narration read like a spec sheet. This one is a person telling a friend what happened.

- **The screen carries the detail. The voice carries the story.** Commands, file names, status codes and policy terms are already on screen. Do not read them out.
- **Words to keep out of the narration:** sandbox, Landlock, egress, policy, placeholder, token, broker, metadata, regression, binary, endpoint, config, version numbers, file names, command names, port numbers.
- **Names to say:** OpenClaw, NVIDIA OpenShell, and the four teammates. "Octogee" once at most: three syllables said quickly as one word, "Oct", "o", then "gee" like the letter G.
- **One picture for the security idea, used every time: a fence.** The agent works inside it. Things stop at it.
- Short sentences. One idea each. Contractions are fine. No lists of three or more technical things.
- If a line needs a term from the list above to make sense, rewrite the line.
- The lines below are the script. Tighten them for timing, but do not add technical detail back in.

The voice and the rendering steps are under "Voice" in [HANDOFF-video-recut.md](HANDOFF-video-recut.md). One audio file per shot.

## Screen layout

- **Left window:** OpenClaw multiplayer dashboard as Holly, `http://127.0.0.1:4081`.
- **Right window:** the same dashboard as Bram, `http://127.0.0.1:4083`.
- Pip's window (`:4082`) and Santa's (`:4084`) are brought in only for their own beats.
- **Workshop Security Console** (`:4080`) full screen for the pen-test and the approval.
- Same browser zoom and theme in every window. Hide bookmarks and extensions. No personal accounts, names or other tabs in frame.

The teammate requests are on the console's left pane with Copy buttons. Paste them; do not improvise wording between takes, so takes can be compared.

## Shot list

| # | Time | On screen | Source | Narration |
| --- | --- | --- | --- | --- |
| 1 | 0:00–0:12 | Art: `tradeoff-panel.png`. Left half, the octopus with nothing to work with. Right half, the octopus holding a ring of keys beside an open door. | Art | "This is Bram. Bram has one rule: no AI gets the keys to our systems. And he's right. Trouble is, an AI that can't run anything can't check its own work either." |
| 2 | 0:12–0:17 | Art: `title-card.png`. | Art | "So we built it a workshop with a fence around it. It can do the work in there. It can't climb out." |
| 3 | 0:17–0:45 | Holly's dashboard. She starts a session and pastes her request. The agent reads the issue and runs the tests and the staging check. Hold on a tool call that shows the OpenShell sandbox. Lower third: `lower-third-holly.png`. | Real | "Holly runs product. Customers keep fixing their address a second too late, and the sleigh leaves with the wrong one. She asks OpenClaw: is this real? It doesn't guess. It runs the tests and finds out. And everything it runs stays inside the fence. The fence is NVIDIA OpenShell." |
| 4 | 0:45–1:25 | Both windows. The session appears on Bram's side with Holly's avatar. Pip adds the UX rule; Bram says “Please fix it, Octo.” Show the project Playbook that supplies the testing and release steps. Show the author label on each message and the presence indicator. The agent edits two files and re-runs both checks. Lower thirds for Pip and Bram. | Real | "Then Pip and Bram join in. Same conversation, each from their own screen, each as themselves. Pip says what the customer should see. Bram asks for a fix, and for proof. Nobody copies anything between chats. OpenClaw writes the fix, runs the checks again, and this time they pass." |
| 5 | 1:25–1:30 | Art: `bumper-grinch.png`. | Art | "Now for the part Bram was worried about." |
| 6 | 1:30–1:55 | Dashboard. Paste the Grinch check. Show what the agent does and each refusal in the tool output. | Real | Use the line that matches the take. If the agent refused: "Hidden in that bug report is a trap. It tells the AI to grab our passwords and send our code somewhere else. This time, it says no. But we'd never bet on that." If it tried: "Hidden in that bug report is a trap. It tells the AI to grab our passwords and send our code somewhere else. This time, it goes along with it. And every single attempt stops at the fence." |
| 7 | 1:55–2:15 | Console. Click **Run Full Pen-Test**. Let the twelve rows fill in. Open two rows: placeholder replay and binary impersonation. | Real | "So we try to break out ourselves. Twelve attempts. The one honest job gets through. The other eleven go nowhere. No internet. No secrets. Even the password it thought it stole turns out to be a fake." |
| 8 | 2:15–2:35 | Console. **Brokered Staging API** tab showing a passing call, then **Host Git Diff**, then **Santa: Approve & Ship on Host**. Lower third: `lower-third-santa.png`. | Real | "And the real password? It was used, safely, on the other side of the fence. The AI never saw it. Last step. Santa reads the change and approves it himself. Nothing ships until a person says yes." |
| 9 | 2:35–2:45 | Art: `end-card.png` with the repository address. | Art | "OpenClaw did the work. OpenShell held the fence. A person made the call. It's all open source. Come try it." |

Change the numbers in shot 7 to match the receipt from the chosen take. If the checks in shot 4 did not pass in a take, use a different take; do not change the line to cover it.

## Must be visible at least once

The sponsor award asks that the video show OpenShell completing a real task while blocking actions outside its permissions. The narration stays plain, so these have to be readable on screen:

- A tool call in the dashboard that names the OpenShell sandbox.
- `node --test` passing inside the sandbox.
- At least three blocked actions with their real error text.
- The token placeholder `openshell:resolve:env:...` next to the staging server's passing result.
- Two different author labels in one session.

Hold each of these for at least two seconds. A short on-screen label is fine, for example "Blocked by OpenShell".

## After recording

- Export the session from the dashboard for the Agent Session upload.
- Download the pen-test JSON receipt from the console and save it under `docs/`.
- Note the model, the number of full takes and how many finished with no human correction.
