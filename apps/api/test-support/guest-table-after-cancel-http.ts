/**
 * Batch 74 (v15 b73 live, DEMO Store 2 order 10, table B73C A (TEST)): the real guest table read
 * and HTTP app on a local server, for the customer browser spec. A pay-first table whose round 1
 * was paid on a guest's phone ($5.37), round 2 taken by staff on the card machine ($8.90) and round
 * 3 in cash ($7.77; the drawer took $7.75). The guests left and staff cancelled all three. The
 * facts are those the read builds from Payment's and Ordering's records at each moment; the real
 * composition and the app's own handler write the reply.
 */
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app.js";
import { CustomerDiningSessionHandler } from "../src/customer-dining-session.js";
import {
  composeCustomerDiningSession,
  type CustomerDiningSessionFacts,
} from "../src/customer-dining-session-read.js";

/**
 * Before the cancel, after it (card and cash still to give back), once staff gave the cash back
 * (batch 75: the card machine's refund still to make, as v15 order 12 went), and once all went
 * back.
 */
export type GuestTableAfterCancelStage = "taken" | "cancelled" | "cash-back" | "given-back";

const ref = (n: number) => "0198b074-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const cad = (amountMinor: bigint) => ({ amountMinor, currencyCode: "CAD" });
const sentAt = "2026-12-01T15:15:00.000Z";
const rounds = [
  { batch: ref(0x60), item: ref(0x61), name: "Lemon tea (TEST)", total: 537n, sub: 475n },
  { batch: ref(0x70), item: ref(0x71), name: "Har gow (TEST)", total: 890n, sub: 788n },
  { batch: ref(0x80), item: ref(0x81), name: "BBQ pork buns (TEST)", total: 777n, sub: 688n },
] as const;

export function guestTableAfterCancelFacts(
  stage: GuestTableAfterCancelStage,
): CustomerDiningSessionFacts {
  const cancelled = stage !== "taken";
  // What Payment gave back so far: the phone's online refund once confirmed; the card machine's
  // and the drawer's once staff record them (until then, to give back).
  const back = (round: 0 | 1 | 2) =>
    !cancelled
      ? null
      : round === 0 || stage === "given-back" || (round === 2 && stage === "cash-back")
        ? "Refunded"
        : "Pending";
  const taken = [537n, 890n, 775n] as const;
  const staffCancellations = new Map(
    cancelled
      ? rounds.map((round, index) => {
          const state = back(index as 0 | 1 | 2);
          const amount = taken[index] ?? 0n;
          return [
            round.batch,
            {
              reason: "GuestLeft" as const,
              refundedMinor: state === "Refunded" ? amount : 0n,
              pendingMinor: state === "Pending" ? amount : 0n,
            },
          ] as const;
        })
      : [],
  );
  const refunded = [...staffCancellations.values()].reduce((sum, v) => sum + v.refundedMinor, 0n);
  const pending = [...staffCancellations.values()].reduce((sum, v) => sum + v.pendingMinor, 0n);
  return {
    diningSessionReference: ref(0x20),
    tableLabel: "B73C A (TEST)",
    checkedAt: new Date().toISOString(),
    paymentTiming: "PayFirst",
    order: {
      orderNumber: "10",
      batches: rounds.map((round) => ({
        orderBatchReference: round.batch,
        submittedAt: sentAt,
        items: [
          {
            orderItemReference: round.item,
            displayName: round.name,
            quantity: 1,
            lineTotal: cad(round.total),
          },
        ],
      })),
      authorship: new Map(rounds.map((round, index) => [round.batch, index === 0] as const)),
      delivery: new Map(
        rounds.map(
          (round) =>
            [
              round.item,
              {
                phase: cancelled ? ("Cancelled" as const) : ("Submitted" as const),
                deliveredQuantity: 0,
              },
            ] as const,
        ),
      ),
      paymentOutcomes: new Map(rounds.map((round) => [round.batch, "Succeeded" as const] as const)),
      paymentDeadlines: new Map(),
      paymentStarted: new Set(rounds.map((round) => round.batch)),
      unpaidCancellations: new Set(),
      staffCancellations,
      itemCancellations: [],
      itemPrices: new Map(
        rounds.map(
          (round) =>
            [round.item, { subtotal: cad(round.sub), tax: cad(round.total - round.sub) }] as const,
        ),
      ),
      // Payment's card-machine record of round 3: $7.77, the drawer took $7.75.
      roundCashRounding: new Map([[ref(0x80), -2n]]),
      // Batch 75: Payment's card-machine records say how staff took rounds 2 and 3.
      roundTenders: new Map([
        [ref(0x70), "CardMachine" as const],
        [ref(0x80), "Cash" as const],
      ]),
      payments: taken.map((amount) => ({ status: "Succeeded" as const, amount: cad(amount) })),
      refunds: { confirmedMinor: refunded, pendingMinor: pending },
    },
  };
}

export async function startGuestTableAfterCancelHttp(
  allowedOrigin: string,
  stage: () => GuestTableAfterCancelStage,
): Promise<{ readonly url: string; close(): Promise<void> }> {
  const server: Server = createServer(
    createApp({
      customerDiningSession: new CustomerDiningSessionHandler({
        allowedOrigin,
        port: {
          read: async () => composeCustomerDiningSession(guestTableAfterCancelFacts(stage())),
        },
      }),
    }),
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: "http://127.0.0.1:" + (server.address() as AddressInfo).port,
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}
