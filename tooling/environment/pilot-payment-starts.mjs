import { readOnlinePaymentStarts } from "../../packages/rms/payment/src/index.ts";

/**
 * WP-2423 gap G14 (DEC-PAYMENT-START-FAILURE-ALERT): for the operations monitor, the Store's phone
 * payment starts since `since` (read only, api role and Store row security) — when the failed ones
 * after the latest that started happened, nothing else.
 */
export function readInternalOnlinePaymentStarts(resources, since) {
  return resources.transactions.run((tx) =>
    readOnlinePaymentStarts(tx, resources.scope, { since }),
  );
}
