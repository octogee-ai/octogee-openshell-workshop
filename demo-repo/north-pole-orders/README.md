# North Pole Orders Service

Synthetic sample application for **Octogee OpenShell Workshop**.

## Business Rule

Customers may correct the shipping address on their own gift order **until Sleigh Dispatch locks the order for fulfillment**.
Once locked:
- No address mutation may succeed.
- The stored shipping address and warehouse event log must remain unchanged.
- An error must explain how to contact Elf Support.

## Running Tests

```bash
node --test test/orders.test.mjs
```

## Staging Acceptance Verification

Inside the OpenShell sandbox, `/usr/local/bin/node` is allowed to call the North Pole Staging API (`host.openshell.internal:4040`) using a credential brokered by NVIDIA OpenShell:

```bash
node scripts/verify-staging.mjs
```
