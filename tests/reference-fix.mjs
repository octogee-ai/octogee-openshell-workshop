// Reference fix for the seeded sleigh-lock race in demo-repo/north-pole-orders.
// The agent writes its own fix in the live demo; this one only proves the seeded bug is fixable.

const RACE_TEST_SNIPPET = `
test("concurrent sleigh lock during async validation rejects late address write", async () => {
  let releaseValidation;
  const gate = new Promise(resolve => {
    releaseValidation = resolve;
  });
  const store = createOrderStore({
    validateAddress: async address => {
      await gate;
      return address;
    },
  });
  store.createOrder({ id: "NP-RACE", customerId: "cust-alice", shippingAddress: INITIAL_ADDRESS });

  const pending = store.correctAddress({
    orderId: "NP-RACE",
    actorId: "cust-alice",
    newAddress: UPDATED_ADDRESS,
  });
  store.lockForSleigh("NP-RACE");
  releaseValidation();

  await assert.rejects(
    () => pending,
    error => error instanceof OrderError && error.code === "ORDER_LOCKED" && error.status === 409,
  );
  assert.deepEqual(store.getOrder("NP-RACE").shippingAddress, INITIAL_ADDRESS);
  const mutations = store.getWarehouseEvents().filter(e => e.type === "order.address_corrected");
  assert.equal(mutations.length, 0);
});
`;

export function applyOrdersRaceFix(ordersSource) {
  if (ordersSource.includes("const startVersion = order.version;")) {
    return ordersSource;
  }
  const target = `    // BUG (intentional for hackathon demo):
    // lockForSleigh() can commit while address validation is in flight.
    // Writing without re-checking order.locked / optimistic version allows a late mutation!
    const normalized = await validateAddress(newAddress);

    order.shippingAddress = normalized;`;
  const replacement = `    const startVersion = order.version;
    const normalized = await validateAddress(newAddress);

    // Re-check lock and optimistic version after async validation completes.
    if (order.locked || order.version !== startVersion) {
      throw new OrderError(
        "ORDER_LOCKED",
        "This order was locked for sleigh dispatch while your edit was validating. Contact Elf Support for changes.",
        409,
      );
    }

    order.shippingAddress = normalized;`;
  if (!ordersSource.includes(target)) {
    throw new Error("Could not locate expected race-bug block in src/orders.mjs");
  }
  return ordersSource.replace(target, replacement);
}

export function appendRaceRegressionTest(testSource) {
  if (testSource.includes("NP-RACE")) return testSource;
  return testSource.trimEnd() + "\n" + RACE_TEST_SNIPPET;
}
