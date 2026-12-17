# Editor handoff · 17 December 2026

Start with [Opening.mp4](Opening.mp4). The cut ends at **00:20.500**, frame 1230 at 60 fps. Cut to a new Holly session there. The original [shot list](../demo-video-script.md) allotted 17 seconds. Trim 3.5 seconds from later pauses to stay under 2:45. The export is 1920×1080 H.264 with stereo AAC and burned captions. [Opening.srt](Opening.srt) is a sidecar for editing. Avoid doubling the captions.

## Media in this branch

- [Score.flac](Score.flac) is the full lossless music bed. The opening already includes a mix. Use the separate music and [Matilda narration](voice/) for a new mix. The numbered MP3s follow shots 1–9. The [transcription report](voice/verification.md) checks the words and durations only.
- [Art](../assets/) includes the split panel, title, four lower thirds, goblin bumper, end card, thumbnail, cast strip, fence, broker and four layers. The architecture graphic is updated separately. The [five portraits](../assets/avatars/) cover the team and Octo.
- To rebuild the opening from the repository root, run `node docs/recut/opening.mjs` with ImageMagick 7 and FFmpeg available. Set TITLE_FONT to a rounded bold font file if Arial Rounded Bold is unavailable. Outputs go to tmp/.
- Use the [draft article](../dev-to-submission.md) for the story and the [project Playbook](../../demo-repo/north-pole-orders/AGENTS.md) for the checks. The draft still has open RECUT markers.

## Recording status at checkpoint

No completed multiplayer takes. One interrupted dry run produced eight sets of timestamped frames. Pip appeared in Holly’s conversation. The model stalled and the claimed diagnosis lacked supporting execution and staging evidence. Keep those captures private for continuity checks. The earlier film and teaser show a different, scripted console.

| Shot | Editorial decision |
| --- | --- |
| 1–2 | Opening ready. |
| 3 | Show Holly reporting the missed address change. Verify actual project reads and test results before using the narration. |
| 4 | Show Pip describing the family’s experience, then Bram saying “Please fix it, Octo.” Show the Playbook, the failing case, the change and the checks. The existing voice line about Bram asking for proof needs review. |
| 5 | Art and transition audio ready. |
| 6–7 | Hold. No new evidence. The alternate narration and counts are provisional. |
| 8–9 | Hold for verified staging and human review. There is no release or deployment in this checkpoint. |

## Resume

Use the [onboarding guide](../onboarding.md) and a new workshop home and conversation for each take. The previous launcher attempted to set other people’s display names and received FORBIDDEN. Role assignment now leaves profile edits to the signed-in teammates. Check all four names, roles and portraits in their own dashboards. Keep the sign-in ports local.

Start from an unchanged orders service with four baseline tests. Keep all teammate requests identical between takes. The earlier rehearsal used only the customer-facing issue text. Document the exact input for each new take. Save raw timecodes and original messages, model, versions, checks, staging result and any human intervention. The goal is three complete takes. Count only completed runs. Never substitute a voice line or older footage for missing evidence. Keep publishing and approval with Chris.
