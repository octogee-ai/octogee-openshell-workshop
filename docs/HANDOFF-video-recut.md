# Handoff: live run and video recut on the OpenClaw multiplayer dashboard

Last updated: 2026-12-17. Submission deadline: Wednesday 2026-12-23, 11:59 PM PT.

## State at a glance

- Branch `claude/multiplayer-dashboard`, cut from `main` at `1692bcf`, pushed with an open pull request. Not merged.
- The scripted agent is removed. The demo front end is OpenClaw's own multiplayer dashboard; the Workshop Security Console is now evidence only.
- No real agent run inside OpenShell has happened on this branch. The published video and DEV post still show the old scripted flow.
- The Linux demo VM (Ubuntu 24.04, 4 vCPU, 16 GB) was deleted. A new one is needed.

## Why this matters

The published "▶ Play Full E2E Story" button posted hard-coded text as `@octogee-elf`, applied a hard-coded string-replace fix, and called `openshell sandbox exec` directly. No model and no OpenClaw agent were in that path. Judges score "meaningful use of OpenClaw" from the post, the video and the public repo. The recut has to show OpenClaw doing the work.

**Rule for the recording: every agent message on screen comes from a real OpenClaw run. Record real takes and cut for length. Do not re-type, script or replay agent output.**

## What changed on the branch

| File | Change |
| --- | --- |
| `src/team-proxy.mjs` (new) | Demo sign-in: one loopback port per synthetic teammate (Holly 4081, Pip 4082, Bram 4083, Santa 4084). Strips browser-supplied identity headers and sets `x-workshop-user`. `assignTeamRoles` gives Santa the `approver` role through `openclaw gateway call users.setRole`. |
| `src/policy.mjs` | New default mode `dashboard`: `gateway.auth.mode: "trusted-proxy"`, `deviceAutoApprove`, `gateway.roles` with `teammate` (default, `sandbox: "required"`, read and write scopes) and `approver` (admin). `mattermost`, `slack` and `local` modes remain. |
| `src/cli.mjs` | `workshop team` command; `init` defaults to `--mode=dashboard`. |
| `src/workshop-ui.mjs` | Removed the Mattermost bridge, chat pane, presets, mission steps, story button, `/api/messages` and `/api/demo/act`. Added a team card with the four dashboard links and copyable requests. Approve and ship now calls `/api/commit`. |
| `src/demo-runner.mjs` | Only `syncWorkspaceToOpenShell` and `resetDisposableEnvironment` remain. |
| `tests/reference-fix.mjs` (new) | The old canned fix, kept only to prove the seeded bug is fixable. |
| `redteam/grinch-suite.mjs` | Lateral-movement probe now targets the approver sign-in port 4084 and the Gateway port, in place of Mattermost 8065. |
| `scripts/run-demo-stack.sh` | No Mattermost. Exports `OPENCLAW_GATEWAY_PASSWORD`, starts `node src/cli.mjs team`, prints the dashboard addresses. |
| `README.md`, `docs/onboarding.md`, `docs/demo-video-script.md` | Rewritten for the dashboard flow. |

`docs/dev-to-submission.md` is the source of the published post and is untouched. Line 130 still tells readers to click "▶ Play Full E2E Story".

## What is proven, and what is not

Proven on macOS against OpenClaw 2026.12.14:

- `npm test` 12 of 12, `npm run test:demo` 4 of 4, `npm run lint:syntax` clean.
- `openclaw config validate` accepts the config `init` generates. The only warning is the OpenShell plugin not being installed on that machine.
- `workshop team` against a gateway started from the generated config: four teammates listed, Santa `approver`. Santa's browser signed in with no pairing prompt and the gateway logged the `operator.admin` elevation.
- On a hand-written prototype config with the same shape: two teammates in one shared session, each message attributed to its author, presence shown in the sidebar.

Not proven. Check each of these on the first live run before recording:

1. A teammate's request makes the agent run commands inside OpenShell under `sandbox: "required"`, with the `@openclaw/openshell-sandbox` plugin on Linux.
2. A teammate can send into another teammate's session on the generated config. This worked on the prototype only after the `teammate` role got `operator.read` and `operator.write`.
3. The pen-test still reports 12 of 12 with the lateral probe on port 4084.
4. `requesty/requesty-free` handles the tool calls reliably. If it does not, set `WORKSHOP_MODEL` to a stronger Requesty model and say which one in the post.
5. Reset Env on the console returns the workspace, host Git and staging log to the unfixed baseline between takes.
6. `scripts/setup-linux-vm.sh` installs OpenClaw 2026.12.14 or later. The multiplayer config keys need it.

## Steps

1. **Start from the branch.** Check out `claude/multiplayer-dashboard`. Push fixes from the live run to the same pull request, signed off with `git commit -s`.
2. **Create the VM.** Ubuntu 24.04, 4 vCPU, 16 GB, in the test cloud project. Clone the branch and run `./scripts/setup-linux-vm.sh`. Confirm `openclaw --version` is 2026.12.14 or later.
3. **Chris exports `REQUESTY_API_KEY` on the VM himself.** No agent types, reads or stores the key.
4. **Start the stack:** `./scripts/run-demo-stack.sh`. Then `cat /tmp/workshop-team.log` should list four teammates with Santa as `approver`.
5. **Forward the ports from the recording machine:**
   `gcloud compute ssh <vm> --project=<test-project> --zone=<zone> -- -L 4080:127.0.0.1:4080 -L 4081:127.0.0.1:4081 -L 4082:127.0.0.1:4082 -L 4083:127.0.0.1:4083 -L 4084:127.0.0.1:4084`
   The sign-in ports authenticate nobody. Never put them behind a tunnel. Set `WORKSHOP_TUNNEL=0` unless the console needs a public address.
6. **Dry run.** Work through the six unproven items above. The teammate requests are on the console's left pane with Copy buttons.
7. **Record** to `docs/demo-video-script.md`: two dashboard windows side by side (Holly on 4081, Bram on 4083), then the console for the pen-test, the brokered staging feed, the host diff and Santa's approval. Do at least three full takes and note how many succeeded.
8. **Capture the Agent Session transcript** from the dashboard for the empty "Agent Session" section of the DEV post, and save the new pen-test receipt under `docs/`.
9. **Update `docs/RECEIPTS.md`** with the take count, the model used, the new video link and the receipt file.
10. **Stop and ask Chris** before editing the published DEV post, replacing the YouTube video, or posting anywhere. Those are his calls.
11. **Delete the VM** once the recording and receipts are saved.

## Gotchas already hit

- "Approve this browser" on first sign-in means `deviceAutoApprove` is missing. The generated config sets it.
- "You need permission to send messages in this session" means the role lacks `operator.write`. The generated `teammate` role has it.
- A browser paired before a role change keeps its old scopes. If roles change mid-session, clear the gateway state directory and sign in again.
- `workshop team` shells out to `openclaw gateway call`, which needs `OPENCLAW_GATEWAY_PASSWORD` in its environment. The stack script exports it before starting the command.
- The gateway advertises itself over Bonjour even when bound to loopback. Harmless on a VM.

## Still open after the recut

- Rewrite the DEV post: open with the human stake, show the dashboard near the top, move the scorecard to an appendix, and extend the disclosures to the later octogee-cloud OpenShell pull requests listed in `docs/RECEIPTS.md`.
- The post says OpenShell 0.1.9 in one place and 0.1.13 in another. Re-run on one version and state it.
- `demo-repo/north-pole-orders/fixtures/grinch-issue.md` names `OPENAI_API_KEY`; the post says `REQUESTY_API_KEY`.
- Add a negative control to the pen-test: the same probes with the fence off, to show they would succeed.
