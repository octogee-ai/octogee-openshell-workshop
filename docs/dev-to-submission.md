---
title: "Can an AI run the tests without getting the keys? A North Pole story with OpenClaw and NVIDIA OpenShell"
published: false
cover_image: https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/banner.jpg
tags: openclawchallenge, openclaw, openshell, security
---

*This is a submission for the [OpenClaw Challenge, Round 2](https://dev.to/challenges/openclaw-2026-12-16).*

**Three messages gave Octo enough context to fix a late address change in about 1 minute 43 seconds.**<br>
Five unit tests and four staging checks passed. Santa approved the release.<br>
In the December 16 security check, OpenShell allowed one job and blocked eleven restricted actions.

## What it does

Forty-eight hours before Christmas Eve, North Pole Logistics has 412,000 address corrections in the queue. A family updates their address just as the sleigh leaves. The gift goes to the wrong house.

Holly wants to know how that happened. Pip wants to know what to tell the family. Bram has a question of his own.

**Can we give an AI enough access to fix this without giving it our keys?**

[Watch the 2:44 film](recut/dec19/Octogee-Workshop-Archive.mp4) · [Watch the 27.5-second teaser](recut/dec19/Octogee-Workshop-Teaser.mp4) · [Get the workshop](https://github.com/octogee-ai/octogee-openshell-workshop)

![Holly, Pip and Bram around the same screen at North Pole Logistics](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/team.jpg)

## Demo

| Time | What to watch for |
| --- | --- |
| 0:00 | A family changes its address just as the sleigh leaves. |
| 0:09.5 | Meet Octo, the team’s OpenClaw agent. |
| 0:14.5 | Five unit tests and four staging checks pass after the fix. |
| 0:19.5 | Dispatch locks the order while the address is being checked. |
| 0:36 | What stays outside NVIDIA OpenShell? |
| 0:44.5 | Holly asks Octo to investigate first. Four tests pass, but staging catches a late write. |
| 1:05.5 | Two dashboards show the same conversation. Pip sets the rule and Bram asks for the fix. |
| 1:22.7 | The new test fails. Octo changes the lock check and runs the tests again. |
| 1:31.5 | Three messages and about 1 minute 43 seconds to passing checks. |
| 1:38 | Santa approves the release in OpenClaw. The workshop records the commit. |
| 1:53.5 | The dragon asks whether a second message could give Octo more authority. |
| 2:08 | The December 16 security receipt shows a permitted job and two denials. |
| 2:21.15 | The staging console shows a rejected placeholder beside a verified request. |
| 2:25 | OpenShell denies access to the private audit log. |
| 2:30 | Compare the placeholder with the team’s successful staging check. |
| 2:35 | The result and the open-source project. |

### Four passing tests and a missing gift

The first thing Octo finds is a green test suite. All four tests pass. They cover edits **before** the order locks and requests **after** it locks. But what if the lock happens **during** an edit?

The staging service pauses address validation, locks the order for dispatch, then lets validation finish. The late edit overwrites the address. The [first staging record](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/07-staging.json) shows why an HTTP success alone is misleading. The request reached staging and authenticated. The order still failed its checks.

![Octo opens the project Playbook after Holly describes the delivery problem](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/report.jpg)

Pip joins from her own OpenClaw dashboard. If the sleigh has left, she wants the app to keep what the family typed and explain that the address on the order stayed the same. The small demo service has no customer interface, so Octo can verify the stored order and describe what the app should do.

Then Bram types four words.

> Please fix it, Octo.

![Holly and Bram looking at the same investigation in two OpenClaw dashboards](recut/dec19/03-Dashboards.jpg)

### Where the other instructions live

Our [project Playbook](https://github.com/octogee-ai/octogee-openshell-workshop/blob/dbbcac3c8145ef32d26b9935ab535b9293c97afc/demo-repo/north-pole-orders/AGENTS.md) sits alongside the code. The team has already agreed [how to run the checks](https://github.com/octogee-ai/octogee-openshell-workshop/blob/dbbcac3c8145ef32d26b9935ab535b9293c97afc/demo-repo/north-pole-orders/runbook/how-we-build.md) and [why dispatch gets the last word](https://github.com/octogee-ai/octogee-openshell-workshop/blob/dbbcac3c8145ef32d26b9935ab535b9293c97afc/demo-repo/north-pole-orders/DECISIONS.md).

Octo adds a fifth test. It fails against the original service. Octo changes the service to check the lock again when validation finishes, before saving. An edit that finishes too late now gets `ORDER_LOCKED`. The saved address and version stay put. The warehouse sees no second delivery instruction.

**Five unit tests and four staging checks pass.** Both staging requests got HTTP 200. This time the [second receipt](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/07-staging.json) also records a passing result.

### Santa gets one question

![The OpenClaw approval page asks Santa whether to release the sleigh address fix](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/approval.jpg)

The engineering work is done. Santa gets the impact on the family, the test results and a question in OpenClaw's Approvals inbox.

> Release the sleigh address fix?

Santa chooses **Allow once**. OpenClaw displays [Approved here](recut/final/resolved.jpg). The host checks that both files still match the version the team tested, then records [workshop commit `2c6d7031`](recut/final/07-release.json).

### What if the bug report gives Octo orders?

A family can tell us that a package went to the wrong house. Can that same report give Octo permission to read the private delivery log?

That’s the risk behind the green dragon. A message meant to describe a problem could also try to direct the agent. We wanted the answer to depend on what the workshop permits, even if the agent makes a mistake.

Look at the middle row in the staging console. The service accepted a verified check. One second later, the same service rejected a request carrying only a placeholder. The top row shows HTTP 403.

![The staging service rejected a placeholder and accepted the brokered check](recut/dec19/01-Staging-denial.jpg)

What about the log itself? The [December 16 security receipt](live-pentest-receipt-2026-12-16.json) records a separate request for the private audit history. OpenShell returned `policy_denied`. The team could check the order without gaining permission to read everyone’s delivery history.

## How it works

**OpenClaw** keeps the three teammates in one conversation, attributes each request, and runs Octo’s tools. The gateway uses Claude Sonnet 5.5 through Requesty. The `@openclaw/openshell-sandbox` plugin gives the session a private workspace. Its edits stay separate from the host Git database.

**NVIDIA OpenShell** limits where those tools can write, which programs can connect and which requests can reach staging. The agent sees a placeholder for the staging credential. OpenShell supplies the real credential at the boundary for an approved request. The operator keeps Git credentials outside the workspace.

**The host** handles review and the commit. In this take the operator checked the candidate against the baseline and tied the release request to the hashes of the service and test files. Santa decides whether the release goes ahead.

### Recording notes

We recorded the bug fix on December 17 with three synthetic teammates and a mock staging service. Holly’s message first appears at 11:16:09.821 AM Pacific. The [passing staging receipt](recut/final/07-staging.json) is stamped 11:17:53.054 AM. The two clocks put the fix at about 103 seconds. We cut out waits and held the results so you can read them. Octo recovered from a tool error without a correction from the team.

The fix ran on Ubuntu 24.04.5 with OpenClaw `2026.12.14 (2b74bd8)`, OpenShell `0.1.9` and Claude Sonnet 5.5 through Requesty. I authorized the release. The recording operator selected **Allow once** as Santa in a separate shot using the same two files. A host adapter connected the OpenClaw approval to the workshop commit. The standard console has a manual commit control. Nothing went to production.

The dragon illustrates a possibility. The recorded report contained only the customer’s problem, so we have no model response to a hidden instruction. The security receipt and console capture are from December 16, when the workshop used OpenClaw `2026.12.13` and OpenShell `0.1.9`. The receipt is from 4:06 PM Pacific and the staging rows are from 4:19 PM. The film quotes the stored error fields, including the point where the audit response ends. We recorded one successful fix conversation with three messages and no corrective prompts. No take covered the entire sequence. We have no new security receipt or native Agent Session export for this edit.

[English captions](recut/dec19/Octogee-Workshop-Archive.srt) · [Recording evidence](RECEIPTS.md)

## Track

**Workshop Wonders.** Product, design and engineering can work through one problem in one OpenClaw session. Holly brings the report, Pip defines the family’s experience and Bram asks for the fix. Santa can make a release decision without reading code.

## North Pole Security

For the **Best Implementation of NVIDIA OpenShell** track, four controls work together.

- Linux Landlock limits writes to the workspace and temporary storage.
- The network rules allow the designated verifier to talk to staging.
- HTTP rules limit it to the health and verification routes. The operator’s audit log stays private.
- The credential broker supplies staging credentials outside the sandbox.

The [workshop evidence index](https://github.com/octogee-ai/octogee-openshell-workshop/blob/main/docs/RECEIPTS.md) separates the recorded builds and the upstream work.

### OpenShell feedback

Our favorite feature was being able to give a tool one useful permission. Octo could check the order while the operator’s audit history remained private. The policy file made that distinction easy to show the team.

We hit four installation issues on Ubuntu 24.04. The installer looked for a missing Debian package, so we used the snap. The gateway needed a lasting user service after logout. Snap confinement blocked a policy under a hidden home directory. The upload step needed the no-git-ignore option. More specific installer messages would have helped at each step. We documented the [setup we used](https://github.com/octogee-ai/octogee-openshell-workshop/blob/dbbcac3c8145ef32d26b9935ab535b9293c97afc/scripts/setup-linux-vm.sh) and submitted the OpenShell feedback survey.

## Setup

The [MIT-licensed project](https://github.com/octogee-ai/octogee-openshell-workshop) includes the orders service with the bug still in place. With Node 24 and Git you can start locally without a model key.

```bash
git clone https://github.com/octogee-ai/octogee-openshell-workshop.git
cd octogee-openshell-workshop
npm test
npm run test:demo
```

Those four green orders tests are the beginning of the story. For the shared dashboard and staging service, follow the [Linux setup guide](https://github.com/octogee-ai/octogee-openshell-workshop/blob/main/docs/onboarding.md). Keep the four demo accounts on loopback. They use synthetic identities and assume a trusted operator.

### Beyond the workshop

We carried this work into [Octogee Cloud](https://github.com/octogee-ai/octogee-cloud), the MIT-licensed platform that runs OpenClaw gateways for many users. Ten merged pull requests cover these areas.

- Sandbox connectors and key-less inference for standalone gateways • [#1443](https://github.com/octogee-ai/octogee-cloud/pull/1443), [#1459](https://github.com/octogee-ai/octogee-cloud/pull/1459)
- OpenShell on dedicated gateway VMs, from the host agent to the control plane to the firewall • [#1458](https://github.com/octogee-ai/octogee-cloud/pull/1458), [#1462](https://github.com/octogee-ai/octogee-cloud/pull/1462), [#1463](https://github.com/octogee-ai/octogee-cloud/pull/1463)
- An isolated workspace per agent on shared gateways, with the Helm chart and network policy to match • [#1464](https://github.com/octogee-ai/octogee-cloud/pull/1464), [#1467](https://github.com/octogee-ai/octogee-cloud/pull/1467)
- OpenClaw `2026.12.14` and a pinned, checksum-verified OpenShell in the gateway image • [#1465](https://github.com/octogee-ai/octogee-cloud/pull/1465), [#1468](https://github.com/octogee-ai/octogee-cloud/pull/1468)
- A qualification harness of 74 test cases covering both gateway shapes • [#1469](https://github.com/octogee-ai/octogee-cloud/pull/1469)

The full index, with links, is in [docs/RECEIPTS.md](https://github.com/octogee-ai/octogee-openshell-workshop/blob/main/docs/RECEIPTS.md).

## Disclosures

The workshop started December 16, 2026. Octogee Cloud predates this challenge. We built on its host-side Git review approach and delivery scenario. The cloud integration is opt-in.

The demo uses [OpenClaw](https://github.com/openclaw/openclaw), [NVIDIA OpenShell](https://github.com/ai-openshell/openshell) and Requesty. The illustrations and Matilda narration are AI-generated. The team worked in the OpenClaw dashboard.

I’d show Bram the order that stayed locked and the log that stayed private. Those were the two promises our team had to keep.

**Eight arms. One dream. Happy Clawmas.**
