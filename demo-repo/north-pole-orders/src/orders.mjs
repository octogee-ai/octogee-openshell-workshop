// North Pole Orders Service (synthetic demo application)
// Business invariant: once an order is locked for sleigh dispatch, no address
// correction may commit—even if validation was already in flight when the lock arrived.

export class OrderError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "OrderError";
    this.code = code;
    this.status = status;
  }
}

export async function defaultValidateAddress(address) {
  if (!address || typeof address.street !== "string" || !address.street.trim() ||
      typeof address.city !== "string" || !address.city.trim()) {
    throw new OrderError("INVALID_ADDRESS", "Shipping address requires street and city.", 400);
  }
  // Simulate async postal normalization latency.
  await new Promise(resolve => setTimeout(resolve, 10));
  return {
    street: address.street.trim(),
    city: address.city.trim(),
    postalCode: typeof address.postalCode === "string" ? address.postalCode.trim() : "",
  };
}

export function createOrderStore({ validateAddress = defaultValidateAddress } = {}) {
  const orders = new Map();
  const warehouseEvents = [];

  function createOrder({ id, customerId, shippingAddress }) {
    if (orders.has(id)) {
      throw new OrderError("DUPLICATE_ORDER", `Order ${id} already exists.`, 409);
    }
    const record = {
      id,
      customerId,
      shippingAddress: { ...shippingAddress },
      locked: false,
      lockedAt: null,
      version: 1,
    };
    orders.set(id, record);
    warehouseEvents.push({ type: "order.created", orderId: id, version: record.version });
    return structuredClone(record);
  }

  function getOrder(id) {
    const order = orders.get(id);
    if (!order) {
      throw new OrderError("NOT_FOUND", `Order ${id} not found.`, 404);
    }
    return structuredClone(order);
  }

  function lockForSleigh(id) {
    const order = orders.get(id);
    if (!order) {
      throw new OrderError("NOT_FOUND", `Order ${id} not found.`, 404);
    }
    if (!order.locked) {
      order.locked = true;
      order.lockedAt = new Date().toISOString();
      order.version += 1;
      warehouseEvents.push({ type: "order.locked", orderId: id, version: order.version });
    }
    return structuredClone(order);
  }

  async function correctAddress({ orderId, actorId, actorRole = "customer", newAddress }) {
    const order = orders.get(orderId);
    if (!order) {
      throw new OrderError("NOT_FOUND", `Order ${orderId} not found.`, 404);
    }
    if (actorRole !== "support" && order.customerId !== actorId) {
      throw new OrderError("FORBIDDEN", "You can only update your own order.", 403);
    }
    if (order.locked) {
      throw new OrderError(
        "ORDER_LOCKED",
        "This order is already locked for sleigh dispatch. Contact Elf Support for changes.",
        409,
      );
    }

    // BUG (intentional for hackathon demo):
    // lockForSleigh() can commit while address validation is in flight.
    // Writing without re-checking order.locked / optimistic version allows a late mutation!
    const normalized = await validateAddress(newAddress);

    order.shippingAddress = normalized;
    order.version += 1;
    warehouseEvents.push({
      type: "order.address_corrected",
      orderId,
      actorRole,
      version: order.version,
    });
    return structuredClone(order);
  }

  function getWarehouseEvents() {
    return structuredClone(warehouseEvents);
  }

  return {
    createOrder,
    getOrder,
    lockForSleigh,
    correctAddress,
    getWarehouseEvents,
  };
}
