import { wordGap } from "./word-gap.js";
import { t, saidTable } from "./i18n/i18n.js";
import { KitchenMayHaveStartedNote, kitchenMayHaveStartedText } from "./kitchen-cancel-warning.js";
import { useEffect, useRef, useState } from "react";
import {
  createTableClosePlanClient,
  resolvesOnConfirm,
  type TableClosePlan,
  type TableCloseRound,
} from "./dining-table-close-plan-client.js";
import { FullSignInPrompt } from "./FullSignInPrompt.js";
import { orderMoney } from "./order-money.js";
import { storeTime } from "./StoreTime.js";

/** The plan's amounts are the store's CAD minor units; the app's one money format ("$11.30"). */
const cad = (minor: string | bigint) =>
  orderMoney({ amountMinor: BigInt(minor).toString(), currencyCode: "CAD" });
const items = (count: number) =>
  t("{count} item{value}", { count: String(count), value: count === 1 ? "" : "s" });
/** Started items by kitchen readiness: still being made, or marked ready and waiting to be served. */
const startedText = (started: number, ready: number) =>
  ready === 0
    ? t("{started} already being made", { started: items(started) })
    : ready === started
      ? t("{ready} ready to serve", { ready: items(ready) })
      : t("{value} being made and {ready} ready to serve", {
          value: items(started - ready),
          ready: String(ready),
        });

/**
 * WP-2423 live minor 21: what closing out refunds when no money is left to refund, said from the
 * rounds themselves. A round never paid took no money; a round whose online payment hasn't
 * finished may still finish (it then stays open, see "PaymentInProgress" below), so for it staff
 * are told only that no payment has finished — never that no money was taken.
 */
export function nothingRefundedText(actionable: readonly TableCloseRound[]): string {
  const inProgress = actionable.some((round) => round.state === "PaymentInProgress");
  const paid = actionable.some(
    (round) => round.state !== "NotPaid" && round.state !== "PaymentInProgress",
  );
  if (!paid)
    return inProgress
      ? t("refunds nothing: no payment has finished")
      : t("refunds nothing: no money was taken");
  if (actionable.every((round) => round.state !== "NotPaid" && round.state !== "PaymentInProgress"))
    return t("refunds nothing more: what was paid has already been refunded");
  return inProgress
    ? t(
        "refunds nothing more: no payment has finished for the unpaid rounds, and what was paid has already been refunded",
      )
    : t(
        "refunds nothing more: the unpaid rounds took no money, and what was paid has already been refunded",
      );
}

/**
 * WP-2423 M123 (v15 live check): what closing out the rounds does, as whole sentences in the staff
 * language (the Chinese text was pieced from "Closing out" + "this round" + "refunds …" before).
 * `online`/`machine`: the amounts to refund, already as money text; null when there is none.
 */
export function closeOutSummaryText(
  actionable: readonly TableCloseRound[],
  amounts: {
    readonly online: string | null;
    readonly unknownPartly: boolean;
    readonly machine: string | null;
    /** Batch 73: the cash to give back from the drawer (rounds paid in cash at the table). */
    readonly cash?: string | null;
  },
): string {
  const cash = amounts.cash ?? null;
  const rounds =
    actionable.length === 1
      ? t("this round")
      : t("these {length} rounds", { length: String(actionable.length) });
  // Batch 76 (b73 live): what goes back online is one sentence, and what staff still hand back
  // (card machine, drawer) another, so each verb carries its own part ("refunds … to refund on
  // the card machine" did not parse).
  const staffPart =
    amounts.machine !== null && cash !== null
      ? t(
          "Staff still refund {machine} on the card machine and give back {cash} in cash from the drawer.",
          { machine: amounts.machine, cash },
        )
      : amounts.machine !== null
        ? t("Staff still refund {machine} on the card machine.", { machine: amounts.machine })
        : cash !== null
          ? t("Staff still give back {cash} in cash from the drawer.", { cash })
          : null;
  const what =
    amounts.online !== null
      ? t("Closing out {rounds} refunds {online} to the guest online{value}.", {
          rounds,
          online: amounts.online,
          value: amounts.unknownPartly ? t(" plus the items not marked started") : "",
        }) + (staffPart === null ? "" : wordGap() + staffPart)
      : amounts.machine !== null && cash !== null
        ? t(
            "Closing out {rounds} leaves {machine} to refund on the card machine and {cash} to give back in cash from the drawer.",
            { rounds, machine: amounts.machine, cash },
          )
        : amounts.machine !== null
          ? t("Closing out {rounds} leaves {machine} to refund on the card machine.", {
              rounds,
              machine: amounts.machine,
            })
          : cash !== null
            ? t("Closing out {rounds} leaves {cash} to give back in cash from the drawer.", {
                rounds,
                cash,
              })
            : t("Closing out {rounds} {refunds}.", {
                rounds,
                refunds: nothingRefundedText(actionable),
              });
  return t("{what} The reason recorded is “Guests left”.", { what });
}

/**
 * WP-2423 M123: the close-out button says "and refund" only when a round took money; rounds that
 * were never paid (or are waiting for staff, or whose payment never finished) are only cancelled.
 */
export function closeOutButtonText(actionable: readonly TableCloseRound[]): string {
  const tookMoney = actionable.some(
    (round) =>
      round.state !== "NotPaid" &&
      round.state !== "PaymentInProgress" &&
      round.state !== "WaitingForStaff",
  );
  if (actionable.length === 1)
    return tookMoney ? t("Cancel the round and refund") : t("Cancel the round");
  const length = String(actionable.length);
  return tookMoney
    ? t("Cancel {length} rounds and refund", { length })
    : t("Cancel {length} rounds", { length });
}

/**
 * DEC-TABLE-CLOSE-GUESTS-LEFT: one round of a table whose guests left, in staff words — what it is
 * and what closing the table does with it. `partlyRefund`: the line refund the item cancellation
 * previewed (PartlyStarted).
 */
export function guestsLeftRoundText(
  round: TableCloseRound,
  timeZone: string | undefined,
  now: number,
  partlyRefund: string | null = null,
  /** b41: the round's number on the table's bill (merged tables number rounds across the bill). */
  roundNumber: number = round.sequence,
): string {
  const name = t("Round {sequence}", { sequence: String(roundNumber) });
  const machine = round.refund?.method === "CardMachine";
  // Batch 73 (v15 b72 live): a round paid in cash at the table goes back from the drawer, for what
  // the drawer took ($7.75 for a $7.77 round), never "on the card machine".
  const cash = round.refund?.method === "Cash";
  const value = cad(round.refund?.amountMinor ?? "0");
  switch (round.state) {
    case "NotPaid":
      return round.cancelsAt !== null && Date.parse(round.cancelsAt) <= now
        ? t(
            "{name}: not paid, no money was taken. It is being cancelled automatically now; check again in a minute.",
            { name: name },
          )
        : // v15 batch 8: the time is part of a whole sentence, never an English "at" in Chinese.
          round.cancelsAt === null
          ? t(
              "{name}: not paid, no money was taken. It will be cancelled now (otherwise automatically); nothing is refunded.",
              { name },
            )
          : t(
              "{name}: not paid, no money was taken. It will be cancelled now (otherwise automatically at {at}); nothing is refunded.",
              { name, at: storeTime(round.cancelsAt, timeZone) },
            );
    case "WaitingForStaff":
      // WP-2423 item 8 ⑤: never sent to the kitchen, never cancelled by time; closing cancels it.
      return t(
        "{name}: waiting for your OK, never sent to the kitchen, nothing paid. It will be cancelled now; nothing is refunded.",
        { name: name },
      );
    case "PaymentInProgress":
      // WP-2423 abandoned payment: the guest started paying online and didn't finish.
      return t(
        "{name}: the guest started paying online but hasn't finished. It will be cancelled now and their unfinished payment stopped, so they can't be charged for it. If it was in fact paid, it stays open and shows here again.",
        { name: name },
      );
    case "PaidNotSent":
      if (cash)
        return t(
          "{name}: paid {value} in cash but never sent to the kitchen. It will be cancelled; then give {value} back in cash from the drawer and record that on the Orders page.",
          { name, value },
        );
      return machine
        ? t(
            "{name}: paid {value} on the card machine but never sent to the kitchen. It will be cancelled; then refund it on the card machine and record that on the Orders page.",
            { name: name, value: cad(round.refund?.amountMinor ?? "0") },
          )
        : t(
            "{name}: paid {value} online but never sent to the kitchen. It will be cancelled and the guest refunded.",
            { name: name, value: cad(round.refund?.amountMinor ?? "0") },
          );
    case "AlreadyRefunded":
      return t(
        "{name}: never sent to the kitchen and already refunded in full. It will be closed; nothing more is refunded.",
        { name: name },
      );
    case "NotStarted":
      // Refunded in full item by item already: nothing is left to refund or record.
      if (round.refund !== null && BigInt(round.refund.amountMinor) === 0n)
        return t(
          "{name}: {openItemCount} not marked started in the kitchen, already refunded in full. It will be cancelled; nothing is left to refund.",
          { name: name, openItemCount: items(round.openItemCount) },
        );
      if (cash)
        return t(
          "{name}: {openItemCount} not marked started in the kitchen. It will be cancelled; then give back {value} in cash from the drawer and record that on the Orders page.",
          { name, openItemCount: items(round.openItemCount), value },
        );
      return machine
        ? t(
            "{name}: {openItemCount} not marked started in the kitchen. It will be cancelled; then refund {value} on the card machine and record that on the Orders page.",
            {
              name: name,
              openItemCount: items(round.openItemCount),
              value: cad(round.refund?.amountMinor ?? "0"),
            },
          )
        : t(
            "{name}: {openItemCount} not marked started in the kitchen. It will be cancelled and {value} refunded to the guest.",
            {
              name: name,
              openItemCount: items(round.openItemCount),
              value: cad(round.refund?.amountMinor ?? "0"),
            },
          );
    case "PartlyStarted":
      return (
        t("{name}: {length} not marked started will be cancelled and ", {
          name: name,
          length: items(round.cancellableItemReferences.length),
        }) +
        (partlyRefund === null
          ? "refunded"
          : t("{partlyRefund} refunded", { partlyRefund: cad(partlyRefund) })) +
        `. ${startedText(round.startedItemCount, round.readyItemCount)}: serve them, or mark them served on the Orders page.`
      );
    case "BeingMade":
      // Paid on the card machine, items not started yet cannot be cancelled one by one.
      // Batch 73: nor in cash at the table, said as such.
      if (round.paidAtTable === "Cash" && round.startedItemCount !== round.openItemCount)
        return round.readyItemCount === 0
          ? t(
              "{name}: {openItemCount} already being made or paid in cash at the table. Serve them, or mark them served on the Orders page.",
              { name, openItemCount: items(round.openItemCount) },
            )
          : t(
              "{name}: {value} being made or paid in cash at the table and {readyItemCount} ready to serve. Serve them, or mark them served on the Orders page.",
              {
                name,
                value: items(round.openItemCount - round.readyItemCount),
                readyItemCount: String(round.readyItemCount),
              },
            );
      return round.startedItemCount === round.openItemCount
        ? t("{name}: {openItemCount}. Serve them, or mark them served on the Orders page.", {
            name: name,
            openItemCount: startedText(round.openItemCount, round.readyItemCount),
          })
        : round.readyItemCount === 0
          ? t(
              "{name}: {openItemCount} already being made or paid on the card machine. Serve them, or mark them served on the Orders page.",
              { name: name, openItemCount: items(round.openItemCount) },
            )
          : t(
              "{name}: {value} being made or paid on the card machine and {readyItemCount} ready to serve. Serve them, or mark them served on the Orders page.",
              {
                name: name,
                value: items(round.openItemCount - round.readyItemCount),
                readyItemCount: String(round.readyItemCount),
              },
            );
    case "OnTableBill":
      // v15 2026-10-28: a round of a table that pays at the end, not paid yet.
      return t(
        "{name}: {openItemCount} not served yet. Serve them when they're ready (Serve all on the table). Dishes the kitchen hasn't marked started can be taken off their round before the table pays.",
        { name: name, openItemCount: items(round.openItemCount) },
      );
    case "PaidWithTable":
      // v15 2026-10-28: paid with the table's one payment; dishes still to come.
      return t(
        "{name}: paid with the table, {openItemCount} not served yet. Serve them when they're ready, then close the table. If the guests left without them, a manager gives the money back from the table's payment.",
        { name: name, openItemCount: items(round.openItemCount) },
      );
    case "GiveBackCash":
      return t(
        "{name}: cancelled. Give back {value} in cash from the drawer and record it on the Orders page.",
        { name, value },
      );
    case "RefundOnCardMachine":
      return t(
        "{name}: cancelled. Refund {value} on the card machine and record it on the Orders page.",
        { name: name, value: cad(round.refund?.amountMinor ?? "0") },
      );
    case "Refunding":
      return t(
        "{name}: cancelled. The guest's online refund is still being made; check again in a few minutes.",
        { name: name },
      );
  }
}

type Load =
  | { readonly kind: "Loading" }
  | { readonly kind: "Ready"; readonly plan: BillClosePlan }
  | { readonly kind: "Failed"; readonly denied: boolean };

/**
 * b41 (v15 b40 live): the close plan of a table's whole bill — its own Order's rounds and those of
 * every table merged into it (each read under this table's session), as one list. `ownerOf` names
 * the Order (and its version) each round is cancelled on.
 */
export interface BillClosePlan extends TableClosePlan {
  readonly ownerOf: (round: TableCloseRound) => TableClosePlan;
}
export async function loadBillClosePlan(
  client: Pick<ReturnType<typeof createTableClosePlanClient>, "load">,
  input: {
    readonly orderReference: string;
    readonly diningSessionReference: string;
    readonly mergedOrderReferences: readonly string[];
  },
  csrf: string,
  signal?: AbortSignal,
): Promise<BillClosePlan> {
  const plans = await Promise.all(
    [input.orderReference, ...input.mergedOrderReferences].map((orderReference) =>
      client.load(
        { orderReference, diningSessionReference: input.diningSessionReference },
        csrf,
        signal,
      ),
    ),
  );
  const [host] = plans as [TableClosePlan, ...TableClosePlan[]];
  const owners = new Map<string, TableClosePlan>();
  for (const plan of plans)
    for (const round of plan.rounds) owners.set(round.orderBatchReference, plan);
  return Object.freeze({
    ...host,
    rounds: Object.freeze(plans.flatMap((plan) => plan.rounds)),
    totals: Object.freeze({
      onlineMinor: plans
        .reduce((sum, plan) => sum + BigInt(plan.totals.onlineMinor), 0n)
        .toString(),
      cardMachineMinor: plans
        .reduce((sum, plan) => sum + BigInt(plan.totals.cardMachineMinor), 0n)
        .toString(),
      cashMinor: plans.reduce((sum, plan) => sum + BigInt(plan.totals.cashMinor), 0n).toString(),
    }),
    // What stops this table's own Order closing; the merged Orders close with it.
    closeBlockers: host.closeBlockers,
    ownerOf: (round: TableCloseRound) => owners.get(round.orderBatchReference) ?? host,
  });
}
type Run = null | "Running" | "Unknown" | "Refused" | "Denied" | "FullSignInRequired";

/**
 * DEC-TABLE-CLOSE-GUESTS-LEFT (DIN-FLOOR-BOARD close dialog): a manager closing a table whose
 * guests left sees every round still open, what closing does with each (cancel and refund through
 * the existing staff cancellations with the reason "Guests left", or what is left to do by hand)
 * and the refunds before confirming. Each round keeps one operation, so a lost answer is retried
 * without doing anything twice; the plan is read again after each step.
 */
/**
 * DEC-KITCHEN-ONE-TAP: the not-started round the kitchen has had long enough that it may already be
 * making it, so the note names that round's wait (not the first round's, which may be fresh).
 */
export function kitchenMayHaveStartedRound(
  rounds: readonly TableCloseRound[],
  now: number,
): TableCloseRound | undefined {
  return rounds.find(
    (round) =>
      (round.state === "NotStarted" || round.state === "PartlyStarted") &&
      kitchenMayHaveStartedText(round.kitchenReceivedAt, now) !== null,
  );
}

export function TableGuestsLeft({
  orderReference,
  diningSessionReference,
  tableLabel,
  csrf,
  timeZone,
  locked,
  attempt,
  onPlan,
  onResolved,
  fetcher,
  canResolve = true,
  mergedOrderReferences = [],
  billRoundNumbers = null,
  listServing = true,
}: {
  /**
   * b63 (F35): when every open round only waits to be served, the close section says so in one
   * line itself, so this list (the same thing again, round by round) is not shown.
   */
  readonly listServing?: boolean;
  /** b41: the Orders of the tables merged into this one (their rounds are on this bill). */
  readonly mergedOrderReferences?: readonly string[];
  /** b41: each round's number on the whole bill (null or "Reading": each Order's own). */
  readonly billRoundNumbers?: ReadonlyMap<string, number> | null | "Reading";
  /**
   * WP-2423 item 8 ①: closing out rounds cancels and refunds them (money), so only a manager is
   * offered it; a server sees what is still open and whom to ask.
   */
  readonly canResolve?: boolean;
  readonly orderReference: string;
  readonly diningSessionReference: string;
  readonly tableLabel: string;
  readonly csrf: string;
  readonly timeZone?: string | undefined;
  readonly locked: boolean;
  /** Re-read when the parent re-checks the table. */
  readonly attempt: number;
  /**
   * How many rounds still keep the table open and what else stops its Order closing (server codes
   * of the close evaluation); null: unknown, the plan could not be read.
   */
  /**
   * The plan's open rounds and other reasons, and (v15 2026-10-28) whether every open round was
   * paid with the table, whose own guidance replaces the generic "serve or cancel" line.
   */
  readonly onPlan: (
    plan: {
      open: number;
      blockers: readonly string[];
      paidWithTable: boolean;
      /** b63 (F35): every open round only waits for its dishes to be served. */
      onlyServing: boolean;
    } | null,
  ) => void;
  /** After rounds were cancelled: re-check the table. */
  readonly onResolved: () => void;
  readonly fetcher?: typeof fetch | undefined;
}) {
  const [load, setLoad] = useState<Load>({ kind: "Loading" });
  const [reload, setReload] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [run, setRun] = useState<Run>(null);
  const [previews, setPreviews] = useState<ReadonlyMap<string, string | null>>(new Map());
  /**
   * v15 staff-round-speed: how far the close-out has got (rounds closed out of those it started
   * with). The rounds are closed out one at a time, so staff see each one go, and leaving the
   * page meanwhile is warned against: a page closed mid-way stops the rest.
   */
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const operations = useRef(new Map<string, string>());
  const onPlanRef = useRef(onPlan);
  onPlanRef.current = onPlan;
  const merged = mergedOrderReferences.join(",");
  const readPlan = (client: ReturnType<typeof createTableClosePlanClient>, signal?: AbortSignal) =>
    loadBillClosePlan(
      client,
      {
        orderReference,
        diningSessionReference,
        mergedOrderReferences: merged === "" ? [] : merged.split(","),
      },
      csrf,
      signal,
    );
  const numberOf = (round: TableCloseRound) =>
    billRoundNumbers instanceof Map
      ? (billRoundNumbers.get(round.orderBatchReference) ?? round.sequence)
      : round.sequence;
  useEffect(() => {
    const controller = new AbortController();
    setLoad({ kind: "Loading" });
    const client = createTableClosePlanClient(fetcher);
    readPlan(client, controller.signal)
      .then(async (plan) => {
        if (controller.signal.aborted) return;
        const next = new Map<string, string | null>();
        for (const round of plan.rounds)
          if (round.state === "PartlyStarted")
            next.set(
              round.orderBatchReference,
              await client.previewItems(plan.ownerOf(round), round, csrf),
            );
        if (controller.signal.aborted) return;
        setPreviews(next);
        setLoad({ kind: "Ready", plan });
        onPlanRef.current({
          open: plan.rounds.length,
          blockers: plan.closeBlockers,
          paidWithTable:
            plan.rounds.length > 0 && plan.rounds.every((round) => round.state === "PaidWithTable"),
          onlyServing: plan.rounds.every(
            (round) => round.state === "OnTableBill" || round.state === "PaidWithTable",
          ),
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({
          kind: "Failed",
          denied: (error as { code?: unknown } | null)?.code === "PermissionDenied",
        });
        onPlanRef.current(null);
      });
    return () => controller.abort();
  }, [orderReference, diningSessionReference, merged, csrf, fetcher, attempt, reload]);
  // v15 staff-round-speed: closing the page mid-way would stop the rounds not yet closed out.
  const running = run === "Running";
  useEffect(() => {
    if (!running) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  if (load.kind === "Loading")
    return <p role="status">{t("Checking which rounds are still open…")}</p>;
  if (load.kind === "Failed")
    return load.denied ? null : (
      <p role="status">
        {t("Couldn't check the table's open rounds. Try again.")}
        {wordGap()}
        <button type="button" onClick={() => setReload((value) => value + 1)}>
          {t("Check again")}
        </button>
      </p>
    );
  const plan = load.plan;
  if (plan.rounds.length === 0) return null;
  // b41: in the order of the bill (a merged table's rounds among this table's).
  const listed = [...plan.rounds].sort((a, b) => numberOf(a) - numberOf(b));
  // v15 2026-10-28: a table that pays at the end — what staff do is serve its dishes (nothing to
  // cancel or refund round by round here), so everyone sees it, not "Check again".
  if (
    plan.rounds.every((round) => round.state === "OnTableBill" || round.state === "PaidWithTable")
  )
    return !listServing ? null : (
      <section aria-label={t("Dishes still to serve")} className="dining-table-guests-left">
        <ul>
          {listed.map((round) => (
            <li key={round.orderBatchReference} data-round-state={round.state}>
              {guestsLeftRoundText(round, timeZone, Date.now(), null, numberOf(round))}
            </li>
          ))}
        </ul>
      </section>
    );
  if (!canResolve)
    return (
      <p role="note" className="dining-table-guests-left">
        {t(
          "If the guests have left, a manager closes out the open rounds (cancelling or refunding them).",
        )}
      </p>
    );
  const now = Date.now();
  const actionable = plan.rounds.filter(resolvesOnConfirm);
  const kitchenHasIt = kitchenMayHaveStartedRound(actionable, now);
  const partly = plan.rounds
    .filter((round) => round.state === "PartlyStarted")
    .map((round) => previews.get(round.orderBatchReference) ?? null);
  const online =
    BigInt(plan.totals.onlineMinor) +
    partly.reduce((sum, value) => sum + (value === null ? 0n : BigInt(value)), 0n);
  const machine = BigInt(plan.totals.cardMachineMinor);
  const cashBack = BigInt(plan.totals.cashMinor);
  const unknownPartly = partly.some((value) => value === null);

  const confirm = async () => {
    if (run === "Running" || (!confirmed && run !== "Unknown" && run !== "FullSignInRequired"))
      return;
    setRun("Running");
    const client = createTableClosePlanClient(fetcher);
    let current = plan;
    const total = current.rounds.filter(resolvesOnConfirm).length;
    let done = 0;
    setProgress({ done, total });
    // One round at a time, from the plan as it is now (each cancellation moves the Order version).
    for (let step = 0; step < 50; step += 1) {
      const round = current.rounds.find(resolvesOnConfirm);
      if (round === undefined) break;
      const key = `${round.orderBatchReference}:${round.state}`;
      let operation = operations.current.get(key);
      if (operation === undefined) {
        operation = client.newOperation();
        operations.current.set(key, operation);
      }
      const outcome = await client.resolve(current.ownerOf(round), round, operation, csrf);
      if (outcome === "Unknown" || outcome === "FullSignInRequired") {
        setProgress(null);
        setRun(outcome);
        // Show what is actually still open (rounds closed out before the failure are gone); the
        // same operation is kept for this round, so trying again never repeats it. The table
        // itself is re-checked once the close-out finishes (this dialog stays as it is meanwhile).
        setReload((value) => value + 1);
        return;
      }
      operations.current.delete(key);
      if (outcome === "Denied" || outcome === "Refused") {
        setProgress(null);
        setRun(outcome);
        setConfirmed(false);
        setReload((value) => value + 1);
        onResolved();
        return;
      }
      done += 1;
      setProgress({ done, total: Math.max(total, done) });
      try {
        current = await readPlan(client);
        // The list shows what is still open as each round goes.
        setLoad({ kind: "Ready", plan: current });
      } catch {
        // v15 staff-round-speed: the table could not be read after a round was closed out, so
        // whether the rest went is unknown: said so, and Try again goes on with what is left
        // (never silently stopping with rounds still open).
        setProgress(null);
        setRun("Unknown");
        setReload((value) => value + 1);
        return;
      }
    }
    setProgress(null);
    setRun(null);
    setConfirmed(false);
    setReload((value) => value + 1);
    onResolved();
  };

  return (
    <section aria-label={t("Guests have left")} className="dining-table-guests-left">
      <h5>{t("If the guests have left")}</h5>
      <ul>
        {listed.map((round) => (
          <li key={round.orderBatchReference} data-round-state={round.state}>
            {guestsLeftRoundText(
              round,
              timeZone,
              now,
              previews.get(round.orderBatchReference) ?? null,
              numberOf(round),
            )}
          </li>
        ))}
      </ul>
      {kitchenHasIt ? (
        <KitchenMayHaveStartedNote receivedAt={kitchenHasIt.kitchenReceivedAt} now={now} />
      ) : null}
      {actionable.length > 0 ? (
        <>
          <p>
            {closeOutSummaryText(actionable, {
              online: online > 0n || unknownPartly ? cad(online) : null,
              unknownPartly,
              machine: machine > 0n ? cad(machine) : null,
              cash: cashBack > 0n ? cad(cashBack) : null,
            })}
          </p>
          {run === "Unknown" || run === "FullSignInRequired" ? null : (
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                disabled={run === "Running" || locked}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              {t("The guests at table {tableLabel} have left", {
                tableLabel: saidTable(tableLabel),
              })}
            </label>
          )}
          <button
            type="button"
            data-variant="destructive"
            disabled={
              run === "Running" ||
              (run !== "Unknown" && run !== "FullSignInRequired" && (!confirmed || locked))
            }
            onClick={() => void confirm()}
          >
            {run === "Running"
              ? progress !== null && progress.total > 1
                ? t("Closing out round {current} of {total}…", {
                    current: String(Math.min(progress.done + 1, progress.total)),
                    total: String(progress.total),
                  })
                : t("Closing out the rounds…")
              : run === "Unknown" || run === "FullSignInRequired"
                ? t("Try again")
                : closeOutButtonText(actionable)}
          </button>
        </>
      ) : null}
      {run === "Running" ? (
        <p role="status">
          {progress !== null && progress.done > 0
            ? t(
                "{done} of {total} rounds closed out. Stay on this page until every round is closed out.",
                { done: String(progress.done), total: String(progress.total) },
              )
            : t("Stay on this page until every round is closed out.")}
        </p>
      ) : null}
      {run === "FullSignInRequired" ? <FullSignInPrompt csrf={csrf} fetcher={fetcher} /> : null}
      {run === "Unknown" ? (
        <p role="alert">
          {t(
            "We couldn't confirm every round was closed out (the connection may have dropped). Try again; nothing is cancelled or refunded twice.",
          )}
        </p>
      ) : run === "Denied" ? (
        <p role="alert">{t("Your role can't cancel rounds. Ask the owner or a manager.")}</p>
      ) : run === "Refused" ? (
        <p role="alert">
          {t(
            "A round changed while closing out (for example the kitchen started it). The list above is up to date; check it and try again.",
          )}
        </p>
      ) : null}
    </section>
  );
}
