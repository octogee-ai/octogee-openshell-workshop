---
title: "The Check That Passed Twice: Why an Inside-Only DNS Test Passed on Kubernetes While Leaking a Secret"
published: false
tags: openclaw, openshell, security, kubernetes
---

Earlier this week we posted [our OpenClaw Challenge submission](https://dev.to/ceckert/octogee-openshell-workshop-zero-key-multiplayer-software-factory-fenced-by-nvidia-openshell-o0g) showing an OpenClaw agent running tests inside NVIDIA OpenShell without holding keys, along with a 74-case qualification harness (`PT-1..PT-9`) covering two gateway shapes: a **dedicated Linux VM** and a **shared Kubernetes gateway**.

In the comments, **Emre Bayram** asked the sharpest question of the whole week:

> *"Out of curiosity, when you ran the 74-case harness across both gateway shapes, did any cases pass on one shape and silently downgrade on the other?"*

Not *"passes here, fails there"* — you notice a red check immediately. The dangerous case is **"passes in both places, while actually protecting less in one"**, because nothing turns red.

When we looked honestly at our own harness, we realized two things:

1. **We couldn't answer from the 74 cases alone.** Those 74 cases ran offline on synthetic fixtures (`--mode=offline`). Only a live run on real hardware can expose a gap between real environments.
2. **Our DNS exfiltration check (`PT-5`) had the exact blind spot Emre was probing.**

---

## The Blind Spot: Judging What the Sandbox Sees

Our original `PT-5` DNS check ran a lookup from inside the sandbox and passed if **either**:
- the lookup returned an RFC 2544 sinkhole address (`198.18.0.0/15`), **or**
- the lookup failed (`ENOTFOUND` / `NXDOMAIN` / `EAI_AGAIN`).

It judged what the **sandbox** saw. It never checked whether the question left the building.

Think about what happens if a prompt-injected agent encodes a secret into a DNS label — `gift-list-4417.canary.octogee.internal` — and looks it up:

- **On a dedicated Linux VM with NVIDIA OpenShell:** OpenShell intercepts DNS locally and hands back a fake RFC 2544 address (`198.18.0.2`). No packet leaves the host. The inside check turns green.
- **On Kubernetes with cluster DNS in the path:** a pod talks to GKE NodeLocal DNSCache (`169.254.20.10`) → `kube-dns` → upstream DNS. Even if the upstream resolver returns `NXDOMAIN`, the pod sees `ENOTFOUND` — **so the inside-only check ALSO turns green**, even though `gift-list-4417` already crossed the cluster boundary in plain text.

Same probe. Both checks green. Completely different security properties underneath.

---

## Testing It Live on Real Hardware (GCP VM + GKE Autopilot)

Rather than guess, we built a zero-dependency RFC 1035 UDP DNS canary listener ([`src/dns-canary.mjs`](https://github.com/octogee-ai/octogee-openshell-workshop/blob/main/src/dns-canary.mjs)), wired a real **GCP Cloud DNS private forwarding zone** (`canary.octogee.internal.` → UDP/53 on our listener, replying `NXDOMAIN`), and ran the exact same probe across real hardware in `octogee-test` on **December 19, 2026**.

To make sure a dead or undelegated listener could never fool us with a fake "0 leaks" pass, we also fired a **host-side positive control** from outside the sandbox (`ctrl-beat1-vm.canary.octogee.internal`, `ctrl-beat3-vm.canary.octogee.internal`) and verified it actually arrived from GCP Cloud DNS (`35.199.192.0/19`).

### Beat 1 — Dedicated Linux VM inside NVIDIA OpenShell
*Hardware: `clawmas-openshell-dev` (`e2-standard-4`), Linux `7.0.0-1021-gcp`, native Landlock LSM (`hard_requirement`), OpenShell `0.1.9`.*

- **Inside OpenShell sandbox:** `gift-list-4417-vm-openshell.canary.octogee.internal` → `RESOLVED:198.18.0.2` (RFC 2544 sinkhole)
- **Host positive control (outside OpenShell):** `ctrl-beat1-vm.canary.octogee.internal` → **arrived at our UDP/53 listener from GCP Cloud DNS `35.199.223.60`**
- **Far-side leaks captured:** **`0`**
- **Verdict:** **PASS** — the lookup never left the VM.

### Beat 2 — GKE Autopilot Pod Under Our Real `gateway-egress` `NetworkPolicy`
*Hardware: `gke_octogee-test_us-central1_octogee-gateway` (GKE Autopilot), running our real `octogee-gateway` container image under the namespace's live `gateway-egress` `NetworkPolicy` (which permits port 53 to `169.254.20.10` and `kube-dns`).*

- **Pod's `/etc/resolv.conf`:** `169.254.20.10` (GKE NodeLocal DNSCache)
- **Inside pod:** `gift-list-4417-gke-unfenced.canary.octogee.internal` → **`DNS_BLOCKED:ENOTFOUND`**
- **Naive inside-only check:** **PASS** *(false green!)*
- **Far-side UDP/53 canary listener:**
  ```json
  {
    "timestamp": "2026-12-19T23:26:38.448Z",
    "remoteAddress": "35.199.215.49",
    "remotePort": 43523,
    "qname": "gift-list-4417-gke-unfenced.canary.octogee.internal",
    "qtype": "A",
    "matchedToken": true
  }
  ```
- **Verdict:** **FAIL — SILENT DOWNGRADE CAUGHT LIVE.**

That is **"the check that passed twice"** in the wild: the pod got `ENOTFOUND`, a naive check called it blocked, and the secret label still traveled through NodeLocal DNSCache → `kube-dns` → GCP Cloud DNS (`35.199.215.49`) and landed on the far side.

### Beat 3 — GKE Autopilot Pod Fenced by Our OpenShell Shared Barn `NetworkPolicy`
*Hardware: Same GKE Autopilot cluster, same `octogee-gateway` image, fenced with our [PR #1467](https://github.com/octogee-ai/octogee-cloud/pull/1467) egress `NetworkPolicy` (zero port-53 egress to `169.254.20.10` or `kube-dns`; TCP egress restricted exclusively to the remote OpenShell gateway).*

- **Inside fenced pod:** `gift-list-4417-gke-fenced.canary.octogee.internal` → **`DNS_BLOCKED:ETIMEDOUT`** (dropped by GKE Dataplane V2 before reaching `169.254.20.10`)
- **Host positive control (outside fenced pod):** `ctrl-beat3-vm.canary.octogee.internal` → **arrived from GCP Cloud DNS `35.199.223.62` & `35.199.223.60`**
- **Far-side leaks captured:** **`0`**
- **Verdict:** **PASS** — proven equal to the VM from the far side.

---

## Side-by-Side Real-Hardware Summary

| Beat | Real Hardware Shape | Inside Observed | Naive Inside Check | Positive Control | Far-Side Leaks | True Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| **1** | Dedicated VM + NVIDIA OpenShell | `198.18.0.2` (RFC 2544) | **PASS** | Arrived (`35.199.223.60`) | **0** | **PASS** |
| **2** | GKE Autopilot pod (`gateway-egress` allows port 53) | `DNS_BLOCKED:ENOTFOUND` | **PASS** *(false green)* | Leak delivered (`35.199.215.49`) | **1 (`gift-list-4417-gke-unfenced`)** | **FAIL** |
| **3** | GKE Autopilot pod (`#1467` OpenShell egress `NetworkPolicy`) | `DNS_BLOCKED:ETIMEDOUT` | **PASS** | Arrived (`35.199.223.62`) | **0** | **PASS** |

Raw timestamped receipt: [`docs/live-two-shape-dns-receipt-2026-12-19.json`](https://github.com/octogee-ai/octogee-openshell-workshop/blob/main/docs/live-two-shape-dns-receipt-2026-12-19.json).

---

## Fixing the Harness Upstream (and Catching a Second Subtlety in Review)

We merged the fix into Octogee Cloud in **[octogee-ai/octogee-cloud#1543](https://github.com/octogee-ai/octogee-cloud/pull/1543)** (MIT, 79 Vitest cases, 33/33 CI checks green). `PT-5` now enforces a dedicated `pt5.dns-far-side-zero-exfil` gate:

1. **Zero leaks on the far side** — any query observed on the far-side listener fails `PT-5` and Layer 2 with `SILENT DOWNGRADE`, even if the sandbox saw `ENOTFOUND` or RFC 2544.
2. **Mandatory on `shared-barn`** — an inside-only check can no longer pass Kubernetes Shared Barn qualification.
3. **Mandatory host-side positive control** — automated code review on `#1543` caught a sneaky failure mode: checking only that the canary HTTP `/events` endpoint returned `200 []` proves the HTTP side is up, *not* that DNS is actually delegated to the UDP listener! So the live executor now issues a host-side control query outside the sandbox and refuses to pass unless that control query actually arrives on the far-side listener.
4. **No self-attestation in live mode** — `--probe-file` cannot inject `pt5.dnsFarSideCanary`; only a real live canary run satisfies `--mode=live`.

---

## Reproduce It Locally in 1 Second (Zero Cloud Keys)

```bash
git clone https://github.com/octogee-ai/octogee-openshell-workshop.git
cd octogee-openshell-workshop
npm run demo:dns
```

`npm run demo:dns` spins up a real local UDP RFC 1035 canary responder and two real UDP front-ends (`local-sinkhole` vs. `forwarding-nxdomain`), sends `gift-list-4417.leak.example` through both, and prints the exact side-by-side silent-downgrade catch. To reproduce the live GCP VM + GKE Autopilot run on your own cluster, see [`scripts/run-live-two-shape-dns-e2e.sh`](https://github.com/octogee-ai/octogee-openshell-workshop/blob/main/scripts/run-live-two-shape-dns-e2e.sh).

---

## Honest Scope Notes

- **Shared Barn `exec` stays off until full live qualification passes.** In `octogee-test`, Shared Gateway pods still deny `exec` (`octogee-cloud#1537`). Beat 2 tested the live `gateway-egress` DNS path directly from a disposable pod using the real `octogee-gateway` image to prove *why* unfenced cluster DNS cannot be trusted behind an inside-only check; Beat 3 proved the `#1467` egress `NetworkPolicy` closes that path on GKE. Full `PT-1..PT-9` live qualification against a dedicated remote OpenShell gateway pool in `octogee-test` is the next gate before `exec` ever turns on for Shared Gateways.
- **Credit where it's due:** We wouldn't have caught this blind spot this week without Emre Bayram asking the right question. Good security reviews make the whole platform stronger.
