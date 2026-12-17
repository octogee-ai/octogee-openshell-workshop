# Octogee OpenShell Workshop · final cut · December 17

Use the [full film](final/Octogee-Workshop.mp4) and [DEV cover video](final/Octogee-Banner.mp4). Both have burned captions, H.264 1920×1080 video at 60 fps and stereo AAC. The [film SRT](final/Octogee-Workshop.srt) and [cover SRT](final/Octogee-Banner.srt) support search and editing. Avoid doubling captions. The [article](../dev-to-submission.md) uses the new files, with direct links until the YouTube IDs are available.

## Edit decisions

| Film | Picture and source |
| --- | --- |
| 0:00–0:26 | The original North Pole Logistics opening, the address race and the three elves. The queue count is part of the story. |
| 0:26–0:39 | Octo and the workshop, using the original glass box art. |
| 0:39–1:00 | Take 07. Holly asks about the family’s address. Four tests pass. Staging catches the late edit. |
| 1:00–1:32 | Pip and Bram join. Octo reads the Playbook, adds a failing test, rechecks the dispatch lock and verifies the fix. |
| 1:32–1:47 | A separate capture of the native OpenClaw request, one-time approval, then the workshop commit. Santa decides on the release only. |
| 1:47–2:11 | The original green dragon introduces a possible second request. The issue in the recorded chat contained only the customer report. |
| 2:11–2:32 | Editorial summary from the [December 16 receipt](../live-pentest-receipt-2026-12-16.json). The private audit-log request was denied. The illustration does not show a new injection or a model refusal. |
| 2:32–2:42 | Octo and the project URL. |

The cover is a separate 25-second edit. Both narration tracks use Matilda throughout. [Voice files](final/voice/) are in speaking order for the film as north, octo, matilda-3, Playbook-Matilda, santa, trap, archive, denied and matilda-9. The short uses banner. [Score.flac](Score.flac) is the music source. No sound from the earlier film was mixed in. [Cover still](final/banner.jpg) and [full thumbnail](final/octo.jpg) come from this edit. Verify the files with `cd docs/recut/final && shasum -a 256 -c SHA256SUMS`.

## Recording evidence

One successful multiplayer bug-fix conversation, three planned teammate prompts and no corrective prompts. Zero uninterrupted end-to-end takes. Take 07 is a setup identifier. The edit uses timestamped screen bursts, held frames and crops. It omits waits. Octo recovered from an initial tool failure. The original opening and dragon shots contain no agent output.

The host ran Ubuntu 24.04.5 with OpenClaw 2026.12.14 (2b74bd8), OpenShell 0.1.9 and Claude Sonnet 5.5 through Requesty. The [two staging receipts](final/07-staging.json) both authenticated. Only the second passed the checks. Replaying the regression against the old service gave 4/5, then 5/5 with the fix and four passing staging checks.

Chris authorized the demo fix. The recording operator selected **Allow once** as Santa in the synthetic account. The take-specific host adapter sent a native OpenClaw plugin approval request. It checked the baseline, staging result and file hashes, waited for the decision, rechecked the changes and committed only after approval. [Request](final/approval.jpg) · [Resolution](final/resolved.jpg) · [Redacted receipt](final/07-release.json). The host commit belongs to the private demo repository. No production deployment occurred. The stock workshop console has a separate manual commit control.

## Handoff

The earlier Opening and Live-Playbook files in this directory are development edits. The numbered readings and old storyboards include superseded roles and provisional dialogue. Use only the final/ files for publication. The raw screenshots and adapter remain with the private edit project. Do not publish the raw recordings as a transcript. The native DEV Agent Session, YouTube uploads, live DEV update and a fresh security run remain separate from this deliverable.
