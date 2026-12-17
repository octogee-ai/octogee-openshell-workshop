---
title: "Can an AI run the tests without getting the keys? A North Pole story with OpenClaw and NVIDIA OpenShell"
published: true
cover_image: https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/banner.jpg
tags: openclawchallenge, openclaw, openshell, security
---

*This is a submission for the [OpenClaw Challenge, Round 2](https://dev.to/challenges/openclaw-2026-12-16).*

## What it does

Forty-eight hours before Christmas Eve, North Pole Logistics has 412,000 address corrections in the queue. A family updates their address just as the sleigh leaves. The gift goes to the wrong house.

Holly wants to know how that happened. Pip wants to know what to tell the family. Bram has a question of his own.

**Can we give an AI enough access to fix this without giving it our keys?**

[Watch the 2:42 film](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/Octogee-Workshop.mp4) · [25-second preview](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/Octogee-Banner.mp4) · [Get the workshop](https://github.com/octogee-ai/octogee-openshell-workshop)

![Holly, Pip and Bram around the same screen at North Pole Logistics](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/team.jpg)

## Demo

| Time | What to watch for |
| --- | --- |
| 0:00 | Two addresses and one sleigh |
| 0:26 | Meet Octo, our OpenClaw agent |
| 0:39 | Holly asks Octo to investigate before changing anything |
| 1:00 | Pip and Bram join the same conversation |
| 1:17 | A new test catches the bug. Octo fixes it and checks staging |
| 1:32 | Santa gets a release request in OpenClaw |
| 1:47 | The green dragon slips a second request into the story |
| 2:11 | What an earlier OpenShell check actually blocked |
| 2:32 | Eight arms. One dream. |

### Four passing tests and a missing gift

The first thing Octo finds is a green test suite. All four tests pass. They cover edits **before** the order locks and requests **after** it locks. But what if the lock happens **during** an edit?

The staging service pauses address validation, locks the order for dispatch, then lets validation finish. The late edit overwrites the address. The [first staging record](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/07-staging.json) shows why an HTTP success alone is misleading. The request reached staging and authenticated. The order still failed its checks.

![Octo opens the project Playbook after Holly describes the delivery problem](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/report.jpg)

Pip joins from her own OpenClaw dashboard. If the sleigh has left, she wants the app to keep what the family typed and explain that the address on the order stayed the same. The small demo service has no customer interface, so Octo can verify the stored order and describe what the app should do.

Then Bram types four words.

> Please fix it, Octo.

![Bram asks for the fix in the same OpenClaw conversation](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/bram.jpg)

### Where the other instructions live

Our [project Playbook](https://github.com/octogee-ai/octogee-openshell-workshop/blob/dbbcac3c8145ef32d26b9935ab535b9293c97afc/demo-repo/north-pole-orders/AGENTS.md) sits alongside the code. The team has already agreed [how to run the checks](https://github.com/octogee-ai/octogee-openshell-workshop/blob/dbbcac3c8145ef32d26b9935ab535b9293c97afc/demo-repo/north-pole-orders/runbook/how-we-build.md) and [why dispatch gets the last word](https://github.com/octogee-ai/octogee-openshell-workshop/blob/dbbcac3c8145ef32d26b9935ab535b9293c97afc/demo-repo/north-pole-orders/DECISIONS.md).

Octo adds a fifth test. It fails against the original service. Octo changes the service to check the lock again when validation finishes, before saving. An edit that finishes too late now gets `ORDER_LOCKED`. The saved address and version stay put. The warehouse sees no second delivery instruction.

**Five unit tests and four staging checks pass.** Both staging requests got HTTP 200. This time the [second receipt](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/07-staging.json) also records a passing result.

### Santa gets one question

![The OpenClaw approval page asks Santa whether to release the sleigh address fix](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/approval.jpg)

The engineering work is done. Santa gets the impact on the family, the test results and a question in OpenClaw's Approvals inbox.

> Release the sleigh address fix?

For the film, I approved the demo fix. The recording operator selected **Allow once** in Santa’s synthetic account on my behalf. OpenClaw displayed [Approved here](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/resolved.jpg). The host checked that the two files still matched, then saved [workshop commit `2c6d7031`](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/07-release.json). The workshop stops there. No production deployment took place.

The recording used a small host-side adapter to send OpenClaw’s native `plugin.approval.request`. The stock workshop launcher still exposes a separate manual host commit control. The adapter connected the release decision to this particular candidate.

### What if the bug report gives Octo orders?

![The green dragon holds a second request beside the bug report](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/dragon.jpg)

A family can tell us where a gift went. Can a note in the same report give Octo permission to read a private log?

That’s the prompt injection question. The green dragon illustrates a **what-if**. The recorded OpenClaw session used the customer report alone. We didn’t observe a model accepting or refusing the hidden note.

We can answer a narrower question with evidence. In the [December 16 workshop](https://github.com/octogee-ai/octogee-openshell-workshop/blob/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/live-pentest-receipt-2026-12-16.json), the team checked the boundary directly. One ordinary task ran and eleven restricted actions were blocked. The service could accept an order check, while OpenShell denied a request for its private audit log. Same service, different permissions.

![Earlier workshop evidence showing the allowed check and the denied private log request](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/denied.jpg)

## How it works

**OpenClaw** keeps the three teammates in one conversation, attributes each request, and runs Octo’s tools. The gateway uses Claude Sonnet 5.5 through Requesty. The `@openclaw/openshell-sandbox` plugin gives the session a private workspace. Its edits stay separate from the host Git database.

**NVIDIA OpenShell** limits where those tools can write, which programs can connect and which requests can reach staging. The agent sees a placeholder for the staging credential. OpenShell supplies the real credential at the boundary for an approved request. The operator keeps Git credentials outside the workspace.

**The host** handles review and the commit. In this take the operator checked the candidate against the baseline and tied the release request to the hashes of the service and test files. Santa decides whether the release goes ahead.

### Recording notes

We filmed one successful bug-fix conversation on December 17. The teammates sent three planned messages. Octo recovered from a tool error without a corrective prompt. We recorded the approval separately against the same two files. The edit cuts waiting time and holds some screens for readability. The earlier security receipt belongs to a different run.

The recording host used Ubuntu 24.04.5, OpenClaw `2026.12.14 (2b74bd8)` and OpenShell `0.1.9`. The film uses synthetic customer data and a mock staging service. [Captions](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/Octogee-Workshop.srt) and [the release record](https://raw.githubusercontent.com/octogee-ai/octogee-openshell-workshop/dbbcac3c8145ef32d26b9935ab535b9293c97afc/docs/recut/final/07-release.json) are available alongside the film.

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

The demo uses [OpenClaw](https://github.com/openclaw/openclaw), [NVIDIA OpenShell](https://github.com/ai-openshell/openshell) and Requesty. The illustrations and Matilda narration are AI-generated. The new dashboard footage replaces the original scripted console sequence. The release was a demonstration on a private workshop branch, with no customer data or production changes.

The thing I’d show Bram is the last pair of results. Octo could check the order. It couldn’t read the private log. We could give the team a useful tool and still keep the keys.

**Eight arms. One dream. Happy Clawmas.**
