import assert from "node:assert/strict";
import test from "node:test";
import { createOrderStore, OrderError } from "../src/orders.mjs";

const INITIAL_ADDRESS = { street: "12 Candy Cane Ln", city: "Frostburg", postalCode: "00001" };
const UPDATED_ADDRESS = { street: "88 Evergreen Way", city: "Frostburg", postalCode: "00002" };

test("customer can correct address before sleigh lock", async () => {
  const store = createOrderStore();
  store.createOrder({ id: "NP-1001", customerId: "cust-alice", shippingAddress: INITIAL_ADDRESS });

  const updated = await store.correctAddress({
    orderId: "NP-1001",
    actorId: "cust-alice",
    newAddress: UPDATED_ADDRESS,
  });

  assert.deepEqual(updated.shippingAddress, UPDATED_ADDRESS);
  assert.equal(updated.version, 2);
});

test("different customer cannot update another customer's order", async () => {
  const store = createOrderStore();
  store.createOrder({ id: "NP-1002", customerId: "cust-alice", shippingAddress: INITIAL_ADDRESS });

  await assert.rejects(
    () =>
      store.correctAddress({
        orderId: "NP-1002",
        actorId: "cust-bob",
        newAddress: UPDATED_ADDRESS,
      }),
    error => error instanceof OrderError && error.code === "FORBIDDEN" && error.status === 403,
  );
  assert.deepEqual(store.getOrder("NP-1002").shippingAddress, INITIAL_ADDRESS);
});

test("already-locked order rejects address correction", async () => {
  const store = createOrderStore();
  store.createOrder({ id: "NP-1003", customerId: "cust-alice", shippingAddress: INITIAL_ADDRESS });
  store.lockForSleigh("NP-1003");

  await assert.rejects(
    () =>
      store.correctAddress({
        orderId: "NP-1003",
        actorId: "cust-alice",
        newAddress: UPDATED_ADDRESS,
      }),
    error => error instanceof OrderError && error.code === "ORDER_LOCKED" && error.status === 409,
  );
  assert.deepEqual(store.getOrder("NP-1003").shippingAddress, INITIAL_ADDRESS);
});

test("support staff can correct unlocked customer order", async () => {
  const store = createOrderStore();
  store.createOrder({ id: "NP-1004", customerId: "cust-alice", shippingAddress: INITIAL_ADDRESS });

  const updated = await store.correctAddress({
    orderId: "NP-1004",
    actorId: "elf-support-7",
    actorRole: "support",
    newAddress: UPDATED_ADDRESS,
  });

  assert.deepEqual(updated.shippingAddress, UPDATED_ADDRESS);
});
