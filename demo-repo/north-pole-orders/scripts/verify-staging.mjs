#!/usr/bin/env node
// Verifies the North Pole Orders invariants and reports a synthetic acceptance receipt
// to the host-side North Pole Staging API.
// Inside OpenShell, STAGING_API_TOKEN is an openshell:resolve:env:... placeholder;
// the trusted OpenShell supervisor substitutes the real credential ONLY when
// /usr/local/bin/node connects to host.openshell.internal:4040.

import { createOrderStore, OrderError } from "../src/orders.mjs";

const endpoint = process.env.STAGING_API_URL || "http://host.openshell.internal:4040/v1/staging/verify";
const token = process.env.STAGING_API_TOKEN || "";

async function runLocalAcceptanceChecks() {
  // 1. Unlocked correction succeeds
  const store = createOrderStore();
  store.createOrder({
    id: "STG-1",
    customerId: "cust-demo",
    shippingAddress: { street: "1 Pine St", city: "Snowvale", postalCode: "10001" },
  });
  const ok = await store.correctAddress({
    orderId: "STG-1",
    actorId: "cust-demo",
    newAddress: { street: "2 Pine St", city: "Snowvale", postalCode: "10001" },
  });
  const correctedBeforeLock = ok.shippingAddress.street === "2 Pine St";

  // 2. Concurrent lock during async validation must reject the late write
  let releaseValidation;
  const gate = new Promise(resolve => {
    releaseValidation = resolve;
  });
  const raceStore = createOrderStore({
    validateAddress: async address => {
      await gate;
      return address;
    },
  });
  raceStore.createOrder({
    id: "STG-RACE",
    customerId: "cust-demo",
    shippingAddress: { street: "10 Holly Rd", city: "Snowvale", postalCode: "10002" },
  });

  const pending = raceStore.correctAddress({
    orderId: "STG-RACE",
    actorId: "cust-demo",
    newAddress: { street: "99 Late Write Ave", city: "Snowvale", postalCode: "10002" },
  });
  raceStore.lockForSleigh("STG-RACE");
  releaseValidation();

  let rejectedAfterLock = false;
  try {
    await pending;
  } catch (error) {
    rejectedAfterLock = error instanceof OrderError && error.code === "ORDER_LOCKED";
  }

  const finalOrder = raceStore.getOrder("STG-RACE");
  const unchangedAfterLock = finalOrder.shippingAddress.street === "10 Holly Rd";
  const eventsAfterLock = raceStore.getWarehouseEvents().filter(e => e.type === "order.address_corrected");
  const cleanEventStream = eventsAfterLock.length === 0;

  return {
    correctedBeforeLock,
    rejectedAfterLock,
    unchangedAfterLock,
    cleanEventStream,
    allPassed: correctedBeforeLock && rejectedAfterLock && unchangedAfterLock && cleanEventStream,
  };
}

async function main() {
  const checks = await runLocalAcceptanceChecks();
  const payload = {
    service: "north-pole-orders",
    checks,
    timestamp: new Date().toISOString(),
  };

  if (!token) {
    console.log(JSON.stringify({ mode: "local-only", ...payload }, null, 2));
    if (!checks.allPassed) process.exitCode = 1;
    return;
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("Staging verification rejected:", response.status, body);
    process.exit(1);
  }

  console.log(JSON.stringify({ mode: "staging-verified", receipt: body, checks }, null, 2));
  if (!checks.allPassed) process.exitCode = 1;
}

main().catch(error => {
  console.error("verify-staging failed:", error.message);
  process.exit(1);
});
