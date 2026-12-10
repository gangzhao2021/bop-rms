import { saidTable, t, listSeparator } from "./i18n/i18n.js";
import { useEffect, useMemo, useState } from "react";
import {
  CurrentOrderLines,
  failedPaymentBatches,
  phoneStoppedBatches,
  orderBill,
  orderCounterCashRoundingMinor,
  orderRefundRows,
  orderTableTaken,
  removedUnpaidItems,
  soldOutRemovedItems,
  waitingForStaffBatches,
  storeCancelledBatches,
  unpaidCancelledBatches,
} from "./CurrentOrderQueuePage.js";
import { DiningRoundsProvider } from "./DiningRounds.js";
import { KitchenReleaseNotice } from "./KitchenReleaseNotice.js";
import {
  PayLaterItemRemoveAction,
  PayLaterRemoveRefusalNotice,
  type PayLaterRemoveRefusal,
} from "./PayLaterItemRemoveAction.js";
import { compRecordLabel, ItemCompAction } from "./ItemCompAction.js";
import { orderMoney } from "./order-money.js";
import { useStoreBusinessDay } from "./StoreBusinessDay.js";
import {
  createCurrentOrderQueueClient,
  tablePaidFullyRefunded,
  tablePaidRefundState,
  type CurrentOrderDetail,
} from "./current-order-queue-client.js";

/**
 * Orders v3 (Owner 2026-10-26): the table's order on the Tables page, round by round, the same as
 * on Orders — each round's dishes, when it was sent, how far the kitchen and serving are, its
 * amount — with "Served" and "All served" right there. Read with the table and again whenever the
 * Tables page rereads it (`refreshKey`).
 */
export function TableOrderRounds({
  orderReference,
  csrf,
  timeZone,
  refreshKey,
  locked = false,
  onBusy,
  onChanged,
  fetcher,
  roundPhones,
  mergedTableLabels = [],
  billRoundNumbers,
}: {
  /**
   * b40 (v15 b39 live): on a table with tables merged into it, each round's number on the
   * whole bill (from checkout's read, by round reference), so the rounds here are numbered as checkout, the split and
   * the guest number them, never each order from 1 again. Absent: the order's own numbers.
   */
  readonly billRoundNumbers?: ReadonlyMap<string, number> | null | "Reading" | undefined;
  /** v15 batch 7: tables merged into this one; their dishes are on this table's bill too. */
  readonly mergedTableLabels?: readonly string[];
  readonly orderReference: string;
  readonly csrf: string;
  readonly timeZone?: string | undefined;
  readonly refreshKey: string;
  readonly locked?: boolean;
  readonly onBusy?: ((busy: boolean) => void) | undefined;
  readonly onChanged?: (() => void) | undefined;
  readonly fetcher?: typeof fetch | undefined;
  /** WP-2423 item 8 ⑤: which phone sent each round (by round reference). */
  readonly roundPhones?: ReadonlyMap<string, number | null> | undefined;
}) {
  const client = useMemo(() => createCurrentOrderQueueClient(fetcher), [fetcher]);
  const today = useStoreBusinessDay()?.businessDate ?? null;
  const [state, setState] = useState<
    | { readonly kind: "Loading" | "Unavailable" | "PermissionDenied" }
    | { readonly kind: "Ready"; readonly detail: CurrentOrderDetail }
  >({ kind: "Loading" });
  const [served, setServed] = useState(0);
  // Coordinator 2026-10-30: dishes that couldn't come off the bill, to comp instead.
  const [compRequest, setCompRequest] = useState<
    { readonly items: readonly string[]; readonly nonce: number } | undefined
  >(undefined);
  const [removeRefusals, setRemoveRefusals] = useState<
    Readonly<Record<string, PayLaterRemoveRefusal>>
  >({});
  useEffect(() => {
    const controller = new AbortController();
    void client
      .loadDetail(orderReference, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) setState({ kind: "Ready", detail });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        // A failed reread keeps the rounds already shown.
        setState((previous) =>
          previous.kind === "Ready"
            ? previous
            : {
                kind:
                  (error as { code?: string } | null)?.code === "PermissionDenied"
                    ? "PermissionDenied"
                    : "Unavailable",
              },
        );
      });
    return () => controller.abort();
  }, [client, orderReference, refreshKey, served]);
  if (state.kind === "PermissionDenied") return null;
  if (state.kind !== "Ready" || billRoundNumbers === "Reading")
    return (
      <p className="order-lines-state" role="status">
        {state.kind === "Loading" || state.kind === "Ready"
          ? t("Reading the table's order…")
          : t("The table's order could not be read. It is read again with the table.")}
      </p>
    );
  const { detail } = state;
  // WP-2423 item 8 ① segment 2: comps and discounts, kept on the record (never removed).
  const compNames = new Map(detail.lines.items.map((line) => [line.orderItemReference, line]));
  const compRecords = detail.order.batches
    .flatMap((batch) => batch.compedItems)
    .map((comp, index) => {
      const dish = compNames.get(comp.orderItemReference)?.name ?? t("Dish");
      return {
        // Batch 60: a line comped in two parts has two records, each listed.
        key: comp.orderItemReference + ":" + String(index),
        label: compRecordLabel(dish, comp, timeZone),
        amountMinor: comp.amountMinor,
      };
    });
  // b63 review (F36, T6): with the bill's rounds, the comped dishes are marked on their rounds and
  // each comp is one record line above the Total (CurrentOrderLines); an older server's bill has
  // no rounds, and keeps the list under the order with what is left to pay.
  const billHasRounds = detail.order.tableBill?.rounds !== undefined;
  const roundNumber = (batch: CurrentOrderDetail["order"]["batches"][number]) =>
    billRoundNumbers == null ? undefined : billRoundNumbers.get(batch.orderBatchReference);
  // DEC-DINE-IN-PAY-LATER (rule 2), item 8 ①: dishes come off the unpaid bill right here. v15
  // b21: with the round they belong to, under its dishes, never stacked under the totals.
  const removeAction = (batch: CurrentOrderDetail["order"]["batches"][number]) =>
    batch.unpaidRemovableItems.length === 0 &&
    removeRefusals[batch.orderBatchReference] === undefined ? null : (
      <fieldset disabled={locked} className="order-cancel-actions table-order-rounds__remove">
        {removeRefusals[batch.orderBatchReference] !== undefined ? (
          <PayLaterRemoveRefusalNotice
            refusal={removeRefusals[batch.orderBatchReference] as PayLaterRemoveRefusal}
            order={detail.order}
            compInstead={(items) => setCompRequest({ items, nonce: Date.now() })}
            refundHref={`/operations/orders/${orderReference}`}
            onDone={() =>
              setRemoveRefusals((current) =>
                Object.fromEntries(
                  Object.entries(current).filter(([key]) => key !== batch.orderBatchReference),
                ),
              )
            }
          />
        ) : null}
        <PayLaterItemRemoveAction
          order={detail.order}
          batch={batch}
          lines={detail.lines.items}
          csrf={csrf}
          fetcher={fetcher}
          // b22: what the round reads on the bill, to say why taking it all off differs.
          roundMinor={orderBill(detail.order)?.rounds?.get(batch.orderBatchReference)?.totalMinor}
          roundNumber={roundNumber(batch)}
          onRefused={(refusal) =>
            setRemoveRefusals((current) => ({
              ...current,
              [batch.orderBatchReference]: refusal,
            }))
          }
          onSettled={() => {
            setServed((count) => count + 1);
            onChanged?.();
          }}
        />
      </fieldset>
    );
  return (
    <section
      className="table-order-rounds"
      aria-label={t("This table's order")}
      // b23 review: where the focus goes when a confirmed comp leaves no comp button.
      data-focus-return="table"
    >
      <DiningRoundsProvider
        orderReference={orderReference}
        csrf={csrf}
        refreshKey={refreshKey + ":" + String(served)}
        locked={locked}
        onBusy={onBusy}
        onChanged={() => {
          setServed((count) => count + 1);
          onChanged?.();
        }}
        fetcher={fetcher}
        closeActions={false}
        billPaid={detail.order.tableBill?.paid != null}
        billFullyRefunded={
          detail.order.tableBill?.paid != null &&
          tablePaidFullyRefunded(detail.order.tableBill.paid)
        }
        billRefundState={
          detail.order.tableBill?.paid != null
            ? tablePaidRefundState(detail.order.tableBill.paid)
            : "None"
        }
      >
        <CurrentOrderLines
          lines={detail.lines}
          cancelledBatches={storeCancelledBatches(detail.view)}
          unpaidCancelledBatches={unpaidCancelledBatches(detail.view)}
          removedItems={removedUnpaidItems(detail.view)}
          soldOutItems={soldOutRemovedItems(detail.view)}
          removedFromBillMinor={detail.order.tableBill?.removedMinor}
          waitingBatches={waitingForStaffBatches(detail.view)}
          failedPaymentBatches={failedPaymentBatches(detail.view)}
          phoneStoppedBatches={phoneStoppedBatches(detail.view)}
          refundRows={orderRefundRows(detail.order, detail.lines, detail.paymentPosition)}
          tableTaken={orderTableTaken(detail.order)}
          // Batch 73: rounds taken in cash at the table say their rounding in the Total.
          counterCashRoundingMinor={orderCounterCashRoundingMinor(detail.order)}
          compRecords={billHasRounds ? compRecords : undefined}
          billRounding={orderBill(
            detail.order,
            mergedTableLabels.length === 0
              ? t("Whole bill to pay")
              : t("Whole bill to pay, with {tables}", {
                  tables: mergedTableLabels.map((label) => saidTable(label)).join(listSeparator()),
                }),
          )}
          rounds={{
            batches: detail.order.batches,
            timeZone,
            today,
            phones: roundPhones,
            // WP-2423 M04: a paid round accepted but not yet in the kitchen says so here too.
            head: (batch) => (
              <KitchenReleaseNotice release={batch.kitchenRelease} now={Date.now()} />
            ),
            action: removeAction,
            number: (batch) => roundNumber(batch) ?? batch.sequence,
          }}
        />
      </DiningRoundsProvider>
      {(() => {
        if (compRecords.length === 0 || billHasRounds) return null;
        // The table's bill (Payment's own figure): what is left to pay after the comps.
        const bill = detail.order.tableBill;
        return (
          <ul className="table-order-rounds__comps" aria-label={t("Comps and discounts")}>
            {compRecords.map((record) => (
              <li key={record.key}>
                <span>{record.label}</span>
                <span className="bop-amount">
                  −{orderMoney({ amountMinor: record.amountMinor, currencyCode: "CAD" })}
                </span>
              </li>
            ))}
            {/* b13 (DEC-TAX-WHOLE-RECEIPT), from an older server only: its rounds above say what
                was ordered, so the cent the tax moves by after the comps is said here and the
                whole bill after them below. b15: the rounds, Tax and Total above are the bill's
                own (after the comps), so neither line is needed. */}
            {bill !== null &&
            bill.rounds === undefined &&
            bill.paid === null &&
            bill.mergedInto === undefined &&
            bill.taxRoundingMinor !== undefined ? (
              <li className="table-order-rounds__rounding">
                <span>{t("Tax worked out again after comps")}</span>
                <span className="bop-amount">
                  {BigInt(bill.taxRoundingMinor) < 0n ? "−" : "+"}
                  {orderMoney({
                    amountMinor: (BigInt(bill.taxRoundingMinor) < 0n
                      ? -BigInt(bill.taxRoundingMinor)
                      : BigInt(bill.taxRoundingMinor)
                    ).toString(),
                    currencyCode: "CAD",
                  })}
                </span>
              </li>
            ) : null}
            {/* v15 batch 7: this is the whole table's bill (every round, and the tables merged
                into it), never one round's; a table merged away pays on the other table's bill. */}
            {bill !== null &&
            bill.rounds === undefined &&
            bill.paid === null &&
            bill.mergedInto === undefined ? (
              <li className="table-order-rounds__owed">
                <span>
                  {mergedTableLabels.length === 0
                    ? t("Whole bill to pay after comps")
                    : t("Whole bill to pay after comps, with {tables}", {
                        tables: mergedTableLabels
                          .map((label) => saidTable(label))
                          .join(listSeparator()),
                      })}
                </span>
                <span>{orderMoney({ amountMinor: bill.totalMinor, currencyCode: "CAD" })}</span>
              </li>
            ) : null}
          </ul>
        );
      })()}
      {detail.order.batches.some((batch) => batch.compableItems.length > 0) ? (
        <fieldset disabled={locked} className="order-cancel-actions table-order-rounds__comp">
          <ItemCompAction
            preselect={compRequest}
            order={detail.order}
            lines={detail.lines.items}
            csrf={csrf}
            fetcher={fetcher}
            onSettled={() => {
              setServed((count) => count + 1);
              onChanged?.();
            }}
          />
        </fieldset>
      ) : null}
    </section>
  );
}
