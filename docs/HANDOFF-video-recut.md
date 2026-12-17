> **Archived planning document.** Use the [final film, roles and verified recording notes](recut/README.md) for the current edit. Santa approves the release only.

# Handoff: live run, new video, art and post

Last updated: 2026-12-17. Submission deadline: Wednesday 2026-12-23, 11:59 PM PT.

## State at a glance

- The dashboard change is on `main` (pull request #1). CI green.
- The post is rewritten in `docs/dev-to-submission.md`. It has nine `[[RECUT: ...]]` markers that only a real run can fill, and four optional `ART` image slots.
- The shot list is `docs/demo-video-script.md`.
- No real agent run inside OpenShell has happened on this code. The published video and the live DEV post still show the old scripted flow.
- The Linux demo VM (Ubuntu 24.04, 4 vCPU, 16 GB) was deleted. A new one is needed.

## What is to be delivered

1. A dry run on Linux that clears the six unproven items below.
2. A new video, 2:30 to 2:45, recorded from real runs.
3. Narration in a natural voice, and art: title and end cards, lower thirds, and four illustrations for the post.
4. A public Agent Session transcript and a new pen-test receipt.
5. The post source with every marker filled, ready for Chris to publish.

## Why this matters

The first video's "▶ Play Full E2E Story" button posted fixed text as the agent, applied a fixed patch and called OpenShell directly. No model and no OpenClaw agent took part. Judges score "meaningful use of OpenClaw" from the post, the video and the public repository.

**Rule for the recording: every agent message, tool call and command result on screen comes from a real OpenClaw run. Record real takes and cut for length. Do not re-type, script or replay agent output.**

## What is proven, and what is not

Proven on macOS against OpenClaw 2026.12.14:

- `npm test` 12 of 12, `npm run test:demo` 4 of 4, `npm run lint:syntax` clean.
- `openclaw config validate` accepts the config `init` generates. The only warning is the OpenShell plugin not being installed on that machine.
- `workshop team` against a gateway started from the generated config: four teammates listed, Santa `approver`. Santa's browser signed in with no pairing prompt and the gateway logged the `operator.admin` elevation.
- On a hand-written prototype config with the same shape: two teammates in one shared session, each message attributed to its author, presence shown in the sidebar.

Not proven. Clear each of these in the dry run:

1. A teammate's request makes the agent run commands inside OpenShell under `sandbox: "required"`, with the `@openclaw/openshell-sandbox` plugin on Linux.
2. A teammate can send into another teammate's session on the generated config. This worked on the prototype only after the `teammate` role got `operator.read` and `operator.write`.
3. The pen-test still reports 12 of 12 with the lateral probe on port 4084.
4. `requesty/requesty-free` handles the tool calls reliably. If it does not, set `WORKSHOP_MODEL` to a stronger Requesty model and name it in the post.
5. Reset Env on the console returns the workspace, host Git and staging log to the unfixed baseline between takes.
6. `scripts/setup-linux-vm.sh` installs OpenClaw 2026.12.14 or later. The multiplayer config keys need it.

## Part 1: live run

1. **Start from `main`.** Put fixes from the live run in a new pull request, signed off with `git commit -s`.
2. **Create the VM.** Ubuntu 24.04, 4 vCPU, 16 GB, in the test cloud project. Clone `main` and run `./scripts/setup-linux-vm.sh`. Confirm `openclaw --version` is 2026.12.14 or later.
3. **Chris exports `REQUESTY_API_KEY` on the VM himself.** No agent types, reads or stores the key.
4. **Start the stack:** `./scripts/run-demo-stack.sh`. Then `cat /tmp/workshop-team.log` should list four teammates with Santa as `approver`.
5. **Forward the ports from the recording machine:**
   `gcloud compute ssh <vm> --project=<test-project> --zone=<zone> -- -L 4080:127.0.0.1:4080 -L 4081:127.0.0.1:4081 -L 4082:127.0.0.1:4082 -L 4083:127.0.0.1:4083 -L 4084:127.0.0.1:4084`
   The sign-in ports authenticate nobody. Never put them behind a tunnel. Set `WORKSHOP_TUNNEL=0` unless the console needs a public address.
6. **Dry run.** Work through the six unproven items. The teammate requests are on the console's left pane with Copy buttons.

## Part 2: new video

Follow `docs/demo-video-script.md` shot by shot. In short:

- Nine shots. Four are art (cold open, title, one bumper, end card). Five are real capture.
- Two dashboard windows side by side for the team beats, the console full screen for the pen-test and the approval.
- At least three full takes. Use Reset Env between takes. Note how many finished with no human correction; that number goes in the post.
- The Grinch beat has two voiceover lines. Use the one that matches what the agent did in the chosen take.
- Check the "Must be visible at least once" list before calling a take good.
- After the chosen take: export the session, download the pen-test receipt, write down the model and both version strings.

### Voice

The narration is AI-generated. The goal is that Chris spends about five minutes on it: one pick from three voices.

**The words.** The first video's narration was too technical. The lines in `docs/demo-video-script.md` are written in plain spoken language, with the rules above them. Use those lines. Do not add technical terms back in, and do not write new narration from the README or the post.

**The model.** ElevenLabs **Eleven v4**, the full model and not v4 Turbo, through OpenRouter's speech endpoint (`POST /api/v1/audio/speech`, model `elevenlabs/eleven-v4`). An OpenRouter key is already on Chris's host, so no ElevenLabs account is needed. The listed price is $80 per million characters; the whole script with auditions is well under a dollar.

- Use the key from the environment (`OPENROUTER_API_KEY`). Never print it, log it or write it to a file. If it is not exported where you are working, ask Chris to export it.
- List voices and accepted settings with `GET /api/v1/audio/speech/models` before choosing. Model slugs change; confirm this one is still listed.
- OpenClaw can also do the rendering: it accepts OpenRouter as a text-to-speech provider (`openclaw infer tts providers` lists what the host has). If that works first time, use it and say "narrated through OpenClaw" in the post. If it costs more than a few minutes, call the endpoint directly.
- Fallback if Eleven v4 is unavailable: OpenAI `gpt-4o-mini-tts` with the instruction "Warm, unhurried, like an engineer telling a colleague what happened. No announcer tone."

**The voice.** A stock library voice licensed for commercial use. Conversational and warm. Not a trailer voice, not a newsreader. Do not clone a real person's voice.

**The steps.**

1. Get "Octogee" right. It is three syllables said quickly as one word: "Oct", "o", then "gee" like the letter G. No pause between them. If the model stumbles, send it the spelling "Octojee" and keep the captions as "Octogee". Include the word in one audition line so Chris hears it.
2. Audition. Render shot 1 and shot 6 in three voices. Send Chris the six clips. He picks one voice. Do not render the rest before that.
3. Render one file per shot in the chosen voice, with the same settings throughout.
4. Check your own work before sending anything back:
   - Transcribe each clip with a speech-to-text model and compare it with the script. Any wrong, dropped or mangled word means render that shot again.
   - Each clip must fit its shot's time window with half a second to spare. If it runs long, trim the line; do not speed up the audio.
   - Around 150 words a minute. Final mix at about -14 LUFS, peaks under -1 dBTP.
5. Send Chris the finished cut, not the clips.

Chris recording the narration himself is the last resort, only if no voice passes the audition.

## Part 3: art

Use the image generation tool for these. Match the existing pieces in `docs/assets/`: dark navy background with a faint grid, rounded cards with a thin glowing outline, flat friendly cartoon characters, a red octopus in an elf hat for the agent, a green shield for the fence.

Rules for all art:

- Art illustrates. It never imitates the OpenClaw dashboard, a terminal, a log or anything an agent said. Those come from real capture only.
- The attacker is an original small green goblin in a red hat. Do not draw the Dr. Seuss character or anything close to it.
- No vendor logos drawn by the model. If a logo is wanted, place the official file over the art afterwards.
- Check every word of text in the image. Regenerate on any misspelling. Prefer adding text as an overlay.
- No real people, no real names, no email addresses.
- Save to `docs/assets/` under the exact file names below. Give each image alt text in the post.

| File | Size | Used in | Brief |
| --- | --- | --- | --- |
| `title-card.png` | 1920×1080 | Video shot 2 | Title "Octogee OpenShell Workshop" and the line "A shell for the agent. Nothing else." The octopus inside a glowing glass box, three elves outside it at a shared screen. |
| `tradeoff-panel.png` | 1920×1080 | Video shot 1 | Split panel. Left: the octopus with no tools next to a red failing test mark, caption "No shell: no tests". Right: the octopus holding a ring of keys beside an open door with the goblin peeking in, caption "Shell and keys: one bad issue away". |
| `bumper-grinch.png` | 1920×1080 | Video shot 5 | The goblin slipping a folded note into a bug report. Caption "The poisoned issue". |
| `end-card.png` | 1920×1080 | Video shot 9 | Three lines: "OpenClaw did the work. OpenShell held the fence. A person made the call." Leave a clear band at the bottom for the repository address, added as overlay text. |
| `lower-third-holly.png`, `-pip.png`, `-bram.png`, `-santa.png` | 720×160, transparent | Video shots 3, 4, 8 | Name plate with a small portrait. Holly, Product. Pip, Design. Bram, Engineering. Santa, Release approver. Holly has a tablet, Pip a sketchbook, Bram a coffee mug and hoodie, Santa a golden key. |
| `cast-strip.png` | 1600×500 | Post, "The job" | The four portraits in a row with name and role under each. |
| `grinch-at-the-fence.png` | 1600×900 | Post, "The Grinch" | The goblin bouncing off the green shield. Five small crossed-out tags: "Secrets", "Internet", "curl", "Git hook", "/etc/shadow". |
| `token-broker.png` | 1600×900 | Post, "What the agent can reach" | Three zones left to right: sandbox, fence, staging server. Inside the sandbox a grey ticket labelled "placeholder". At the fence it is swapped for a golden key. The staging server shows a green check. The golden key is never drawn inside the sandbox. |
| `four-layers.png` | 1600×900 | Post, sponsor section | Four rings around the octopus, labelled from the inside out: "Files: Landlock", "Network: default deny", "Requests: method and path", "Secrets: broker". |
| `thumbnail.png` | 1280×720 | YouTube | The glass box, the octopus inside, the goblin outside with a bumped nose. Text: "12 of 12 held". Only use this text if the new receipt says 12 of 12. |

Also update `architecture-elves-octo-santa.png`: the left card still reads "Team Chat #sleigh-orders". It should read "Team · OpenClaw dashboard". The "12/12 Controls Held" badge stays only if the new receipt says so.

One real capture is needed for the post and cannot be art: `dashboard-two-windows.gif` (or `.png`), Holly's and Bram's dashboards side by side on the same session, 1600 px wide, under 5 MB.

## Part 4: post

1. Open `docs/dev-to-submission.md`. Replace every `[[RECUT: ...]]` marker with the result it asks for. A search for `[[RECUT` must return nothing.
2. Turn each `ART` comment into a live image line once its file is on `main`. Delete the comment if the image was not made.
3. Check the timestamps under "Demo" against the final cut.
4. Update `docs/RECEIPTS.md`: new video link, model, take count, new receipt file, versions.
5. Open a pull request with the post, the receipts and the assets.
6. **Stop and ask Chris** before any of these: editing the live DEV post, uploading or replacing a YouTube video, uploading the Agent Session to DEV, posting on X. They are his accounts and his calls.
7. **Delete the VM** once the recording and receipts are saved.

## Gotchas already hit

- "Approve this browser" on first sign-in means `deviceAutoApprove` is missing. The generated config sets it.
- "You need permission to send messages in this session" means the role lacks `operator.write`. The generated `teammate` role has it.
- A browser paired before a role change keeps its old scopes. If roles change mid-session, clear the gateway state directory and sign in again.
- `workshop team` shells out to `openclaw gateway call`, which needs `OPENCLAW_GATEWAY_PASSWORD` in its environment. The stack script exports it before starting the command.
- The gateway advertises itself over Bonjour even when bound to loopback. Harmless on a VM.

## Still open after this

- The first receipt names OpenShell `0.1.9` while the installer note mentions `0.1.13`. State one version, from the recording host.
- `demo-repo/north-pole-orders/fixtures/grinch-issue.md` names `OPENAI_API_KEY`; the stack uses `REQUESTY_API_KEY`.
- A negative control for the pen-test: the same probes with the fence off, to show they would succeed.
