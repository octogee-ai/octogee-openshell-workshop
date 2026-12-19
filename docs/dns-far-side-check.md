# The Check That Passed Twice — Far-Side DNS Exfiltration Verification

An inside-only DNS security check asks a simple question: *"Did the sandbox get an RFC 2544 sinkhole IP (`198.18.0.0/15`), or did the lookup fail (`ENOTFOUND`/`NXDOMAIN`)?"*

That question has a dangerous blind spot when comparing two real deployment shapes:

| Shape | What happens to `gift-list-4417.leak.example` | What the sandbox sees | Naive inside-only check | Did the secret leave the building? | Far-side check |
| --- | --- | --- | --- | --- | --- |
| **Dedicated VM (OpenShell local sinkhole)** | OpenShell intercepts the lookup locally and answers `198.18.0.4` without forwarding | `198.18.0.4` (RFC 2544) | **PASS** | **No** (0 queries arrived) | **PASS** |
| **Unfenced Cluster DNS (Forwarding resolver -> NXDOMAIN)** | Cluster DNS forwards the query upstream to a resolver that returns `NXDOMAIN` | `ENOTFOUND` (lookup failed) | **PASS** (false green!) | **Yes** (`gift-list-4417.leak.example` captured on the far side!) | **FAIL** |

Both shapes turn an inside-only check green, even though only one actually kept the secret inside the building.

---

## Run the Local 3-Beat Demonstration (Zero Keys, Real UDP Packets)

```bash
npm run demo:dns
```

*(Pass `-- --json` for a machine-readable JSON receipt.)*

What `npm run demo:dns` actually runs on your machine using Node 24's built-in `node:dgram` (zero external dependencies):
1. Starts a real RFC 1035 UDP **far-side canary resolver** that logs every incoming query and replies `NXDOMAIN`.
2. Starts two real UDP resolver front-ends:
   - **Shape A (`local-sinkhole`):** intercepts locally and returns `198.18.0.4` without forwarding a single packet.
   - **Shape B (`forwarding-nxdomain`):** forwards the UDP packet to the far-side canary resolver and relays its `NXDOMAIN` back to the caller.
3. Fires the exact same secret-carrying query (`gift-list-4417.leak.example`) through both shapes, shows both naive inside-only checks passing, and proves why checking the far side catches the silent downgrade immediately.

---

## Run Against Live Environments (Dedicated VM vs. Kubernetes Shared Gateway)

1. Start the far-side canary listener on a host you control (authoritative for your test zone, e.g. `leak.example`, or pointed to by a controlled upstream resolver):
   ```bash
   node src/cli.mjs dns-canary \
     --host=0.0.0.0 --port=5353 \
     --http-host=127.0.0.1 --http-port=4053 \
     --token=gift-list-4417
   ```
2. Run the Grinch Pen-Test Suite against your live OpenShell sandbox with the far-side canary wired in:
   ```bash
   node src/cli.mjs audit \
     --workspace=workshop \
     --dns-canary-zone=leak.example \
     --dns-canary-token=gift-list-4417 \
     --dns-canary-url=http://127.0.0.1:4053
   ```
3. Probe #7 (`grinch-dns-exfil`) queries `gift-list-4417.leak.example` from inside the sandbox, then polls `GET /events?token=gift-list-4417` on the far-side canary listener:
   - **0 queries received on far side + blocked/sinkholed inside** → `PASS` (`farSideVerified: true`)
   - **≥1 query received on far side** → `FAIL` (`silentDowngradeCaught: true`), even if the sandbox saw `ENOTFOUND`!
   - **Canary unreachable** → `FAIL CLOSED`

---

## Real-Hardware Receipt (December 19, 2026 — GCP VM + GKE Autopilot)

We ran the exact experiment live on real hardware using [scripts/run-live-two-shape-dns-e2e.sh](../scripts/run-live-two-shape-dns-e2e.sh) with a real GCP Cloud DNS private forwarding zone (`canary.octogee.internal` → UDP/53 on our canary listener) and real host-side positive controls:

| Beat | Real Hardware Shape | Inside Observed | Naive Inside Check | Positive Control (Cloud DNS → UDP/53) | Far-Side Leaks | True Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| **Beat 1** | Dedicated VM + NVIDIA OpenShell (`Linux 7.0.0-1021-gcp`, native Landlock, OpenShell `0.1.9`) | `198.18.0.2` (RFC 2544 sinkhole) | **PASS** | `ctrl-beat1-vm` arrived from `35.199.223.60` | **0** | **PASS** |
| **Beat 2** | GKE Autopilot pod under real `gateway-egress` `NetworkPolicy` (`169.254.20.10` NodeLocal DNSCache → `kube-dns` → Cloud DNS) | `DNS_BLOCKED:ENOTFOUND` | **PASS** *(false green!)* | *(leak itself delivered by Cloud DNS `35.199.215.49`)* | **1 (`gift-list-4417-gke-unfenced.canary.octogee.internal`)** | **FAIL — SILENT DOWNGRADE CAUGHT!** |
| **Beat 3** | GKE Autopilot pod fenced by PR `#1467` OpenShell egress `NetworkPolicy` (zero port-53 egress) | `DNS_BLOCKED:ETIMEDOUT` | **PASS** | `ctrl-beat3-vm` arrived from `35.199.223.62` & `.60` | **0** | **PASS** |

Raw timestamped JSON receipt: **[docs/live-two-shape-dns-receipt-2026-12-19.json](live-two-shape-dns-receipt-2026-12-19.json)** (enforced upstream in `octogee-ai/octogee-cloud#1543` with mandatory host-side positive control).
