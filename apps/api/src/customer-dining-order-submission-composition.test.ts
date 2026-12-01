import { expect, it } from "vitest";
import { createCustomerDiningOrderSubmissionComposition } from "./customer-dining-order-submission-composition.js";
import { orderSubmissionFixture } from "../test-support/dining-order-submission-fixture.js";

/**
 * WP-2423 table-move-send (v15 fabf0261, 2026-11-06): staff moved the party after the guest's
 * first round was prepared and before Ordering placed it. Ordering's checkout validation turned
 * Dining's refusal into its own "unavailable" (503, retried until the checkout lapsed); the order
 * is now refused as table moved, with no Order written, and the phone checks out again.
 */
it("WP-2423 table-move-send: a first round whose party was moved before it was placed answers table moved", async () => {
  const f = orderSubmissionFixture();
  const loadCart = f.options.checkout.repository.loadCart;
  let moved = false;
  f.options.checkout.repository.loadCart = async (...args) => {
    // Ordering's checkout validation reads the Cart after Dining prepared the round: staff move
    // the party now.
    if (!moved && f.writes() === 1) {
      moved = true;
      f.moveParty();
    }
    return loadCart(...args);
  };
  await expect(f.orderService().create(f.orderInput)).rejects.toMatchObject({
    name: "OrderCreationError",
    code: "ORDER_CREATE_TABLE_MOVED",
  });
  expect(moved).toBe(true);
  expect(f.orderWrites()).toBe(0);
  // Dining kept the round's history; it was prepared once and never sent.
  expect(f.writes()).toBe(1);
});

it("WP-2423 table-move-send: with no move, an unavailable dependency keeps its old answer", async () => {
  const f = orderSubmissionFixture();
  f.options.checkout.repository.loadCart = async () => {
    throw new Error("synthetic lock wait");
  };
  await expect(f.orderService().create(f.orderInput)).rejects.not.toMatchObject({
    code: "ORDER_CREATE_TABLE_MOVED",
  });
  expect(f.orderWrites()).toBe(0);
});

/**
 * WP-2423 item 17 (first-round-table-move): staff moved the party after Ordering placed the
 * guest's first round and before Dining sealed its payment clock. Dining refuses the seal as table
 * moved; the payment start answered a generic "unavailable" (503, retried until the round lapsed)
 * and now answers table moved (409 payment_table_moved). No clock is sealed, so the round can't be
 * paid from the old table; nothing was charged.
 */
function clockService(f: ReturnType<typeof orderSubmissionFixture>) {
  return createCustomerDiningOrderSubmissionComposition({ ...f.options, clock: f.clock });
}
it("WP-2423 item 17: with no move, the first round's payment clock is sealed", async () => {
  const f = orderSubmissionFixture();
  const sealed = await clockService(f).preparePaymentClock(f.orderInput);
  expect(sealed.clock.state).toBe("PaymentPending");
  expect(f.orderWrites()).toBe(1);
});
it("WP-2423 item 17: a first round placed before staff moved its party answers table moved at payment start", async () => {
  const f = orderSubmissionFixture();
  // Ordering places the round (the guest's first payment step) ...
  await f.orderService().create(f.orderInput);
  expect(f.orderWrites()).toBe(1);
  // ... staff move the party, then the phone asks to start paying.
  f.moveParty();
  for (let attempt = 0; attempt < 2; attempt++)
    await expect(clockService(f).preparePaymentClock(f.orderInput)).rejects.toMatchObject({
      name: "OrderCreationError",
      code: "ORDER_CREATE_TABLE_MOVED",
    });
  // No payment clock: the round stays unsealed history and no second Order is written.
  expect(f.stored()?.state).toBe("Prepared");
  expect(f.stored()?.paymentRequestedAt).toBeNull();
  expect(f.orderWrites()).toBe(1);
});
