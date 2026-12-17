# Editor handoff · 17 December 2026

Start with [Opening.mp4](Opening.mp4). The cut ends at **00:20.500**, frame 1230 at 60 fps. Cut to a new Holly session there. The original [shot list](../demo-video-script.md) allotted 17 seconds. Trim 3.5 seconds from later pauses to stay under 2:45. The export is 1920×1080 H.264 with stereo AAC and burned captions. [Opening.srt](Opening.srt) is a sidecar for editing. Avoid doubling the captions.

## Media in this branch

- [Score.flac](Score.flac) is the full lossless music bed. The opening already includes a mix. Use the separate music and [Matilda narration](voice/) for a new mix. The numbered MP3s follow shots 1–9. The [transcription report](voice/verification.md) checks the words and durations only.
- [Art](../assets/) includes the split panel, title, four lower thirds, goblin bumper, end card, thumbnail, cast strip, fence, broker and four layers. The architecture graphic is updated separately. The [five portraits](../assets/avatars/) cover the team and Octo.
- To rebuild the opening from the repository root, run `node docs/recut/opening.mjs` with ImageMagick 7 and FFmpeg available. Set TITLE_FONT to a rounded bold font file if Arial Rounded Bold is unavailable. Outputs go to tmp/.
- Use the [draft article](../dev-to-submission.md) for the story and the [project Playbook](../../demo-repo/north-pole-orders/AGENTS.md) for the checks. The draft still has open RECUT markers.

## Take 07 · live bug-fix sequence

[Watch the 53-second edit](Live-Playbook.mp4) with [captions](Live-Playbook.srt). It fits after Opening.mp4. Use [the new Playbook reading](voice/Playbook-Matilda.mp3) for shot 4. The older numbered shot 4 predates Bram’s shorter line. Matilda’s new reading and shot 3 both matched local Whisper transcription after normalizing case and punctuation.

The workspace number identifies the setup attempt. The release decision stays with Santa. **One complete bug-fix sequence, zero corrective prompts, zero full nine-shot takes.** OpenClaw 2026.12.14 (2b74bd8), OpenShell 0.1.9 and Requesty Claude Sonnet 5.5 ran on Ubuntu 24.04.5. The recording copy contained only the customer-facing issue text. The teammates used the three requests from the console. Octo recovered from an initial tool error independently. The edit uses live screen excerpts, held detail frames, crops and illustrated cast art. It omits waiting time.

| Time in the edit | Screen evidence |
| --- | --- |
| 00–21 s | Holly reports the problem. Four tests passed but staging caught the late change. |
| 21–32 s | Pip explains the family’s experience. Bram asks “Please fix it, Octo.” |
| 32–46 s | Octo adds a regression that fails before editing the service. All five tests pass afterwards. |
| 46–53 s | All four staging checks pass. Santa’s review is pending. |

The [two staging events](07-staging.json) match the on-screen receipt IDs. Both requests authenticated. Only the second passed the business checks. The host baseline remained unchanged. Git was unavailable inside the sandbox. The private editor package includes the exported two-file patch, which also passed a separate local replay of five unit tests and four acceptance checks.

Earlier rehearsals exposed a missing policy snapshot, a gateway configuration mismatch and a read-only project mount. Keep those recordings separate. The prior film and teaser document a different, scripted console. Shots 5–9 are still on hold. There is no new security receipt, human approval, deployment or native Agent Session export in this cut.

## Resume

Use the [onboarding guide](../onboarding.md) and a new workshop home and conversation for each take. The previous launcher attempted to set other people’s display names and received FORBIDDEN. Role assignment now leaves profile edits to the signed-in teammates. Check all four names, roles and portraits in their own dashboards. Keep the sign-in ports local.

Start from an unchanged orders service with four baseline tests. Keep all teammate requests identical between takes. The earlier rehearsal used only the customer-facing issue text. Document the exact input for each new take. Save raw timecodes and original messages, model, versions, checks, staging result and any human intervention. The goal is three complete takes. Count only completed runs. Never substitute a voice line or older footage for missing evidence. Keep publishing and approval with Chris.
