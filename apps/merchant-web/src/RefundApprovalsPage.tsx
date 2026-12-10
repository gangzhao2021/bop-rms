import { systemText, t, listSeparator } from "./i18n/i18n.js";
import { sentences, wordGap } from "./word-gap.js";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { StatePanel } from "@bop-rms/ui";
import { WorkspacePage } from "./WorkspacePage.js";
import { noAccessHeading } from "./access-denied.js";
import { NoAccessNotice } from "./NoAccessNotice.js";
import { Freshness, SourceTime, StaffTime } from "./StoreTime.js";
import { StepUpVerification } from "./StepUpVerification.js";
import {
  createRefundApprovalClient,
  declineReasons,
  RefundApprovalClientError,
  type DeclineReason,
  type RefundApprovalEntry,
} from "./refund-approval-client.js";
import {
  declineReasonLabel,
  describeRefundReason,
  escalationReasonLabel,
} from "./refund-reasons.js";
import { formatCad } from "./order-money.js";
import { serviceOperationReference } from "./service-control-client.js";
import { createOrdinaryRefundClient } from "./ordinary-refund-client.js";
import { createCurrentOrderQueueClient, onlinePositionOf } from "./current-order-queue-client.js";
import { FullSignInPrompt } from "./FullSignInPrompt.js";
import {
  createRoleAdministrationPageClient,
  RoleAdministrationPageError,
  type RoleChangeWaitingView,
} from "./role-administration-pages.js";
import { needsFullSignIn } from "./full-sign-in.js";
import { RefundSendAction } from "./RefundExecutionAction.js";
import type { SoleOperatorStatus } from "./refund-approval-client.js";
import {
  createStaffPageClient,
  StaffPageError,
  type StaffRoleRequestView,
} from "./staff-administration-pages.js";

const pollIntervalMs = 3000,
  pollLimit = 40;

type View = Awaited<ReturnType<ReturnType<typeof createRefundApprovalClient>["approvals"]>>;
type Outcome =
  | { readonly kind: "Idle" }
  | { readonly kind: "Busy" }
  | {
      readonly kind: "Sent";
      readonly unknown: boolean;
      /**
       * Follows the refund after approval (WP-2423 item 6): being sent, really sent and waiting
       * for the card provider's answer, refunded; or, when following stops, still waiting for an
       * answer (Sent) or still not sent (NotSent).
       */
      readonly progress: "Sending" | "Sent" | "Refunded" | "StillPending" | "NotSent";
    }
  /** WP-2423 item 4: approved; staff now refund it on the store's card machine and record it. */
  | { readonly kind: "OnMachine" }
  | { readonly kind: "Declined"; readonly declinedAt: string }
  | { readonly kind: "Failed"; readonly message: string; readonly retry: boolean }
  /** WP-2423: refused on an unconfirmed PIN sign-in; verify, then approve or decline again. */
  | { readonly kind: "SignIn" };

/** Why an approval or decline did not go through; a PIN sign-in shows how to confirm it is them. */
export function ApprovalFailureNotice({
  outcome,
  csrf,
  fetcher,
}: {
  readonly outcome: Outcome;
  readonly csrf: string;
  readonly fetcher?: typeof fetch | undefined;
}) {
  if (outcome.kind === "SignIn") return <FullSignInPrompt csrf={csrf} fetcher={fetcher} />;
  return outcome.kind === "Failed" ? <p role="alert">{outcome.message}</p> : null;
}

/**
 * Owner 2026-10-25: what the approver needs to decide, from the order itself (the order detail
 * Orders already reads): what was paid, what is still refundable and the items. Null while it is
 * read or when it cannot be (the card then shows the request alone).
 */
interface OrderFacts {
  readonly paidMinor: bigint | null;
  readonly refundableMinor: bigint | null;
  readonly items: readonly string[];
}
function useOrderFacts(orderReference: string, fetcher?: typeof fetch): OrderFacts | null {
  const [facts, setFacts] = useState<OrderFacts | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void createCurrentOrderQueueClient(fetcher ?? fetch)
      .loadDetail(orderReference, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        const online = detail.order.paidOnline;
        const machine = detail.order.counter?.paidOnCardMachine ?? null;
        const paidMinor =
          online !== null
            ? BigInt(online.amountMinor)
            : machine !== null
              ? BigInt(machine.amountMinor)
              : null;
        // Confirmed refunds only: a refund still pending (this request among them) is not
        // taken off yet (v15 2026-10-25 showed $0.00 refundable for the request itself).
        const refundedMinor =
          online !== null && detail.paymentPosition !== null
            ? // Batch 74: the online payment's own refunds (a table's card or cash ones apart).
              BigInt(onlinePositionOf(detail.paymentPosition).refundedMinor)
            : machine !== null
              ? BigInt(machine.refundedMinor)
              : null;
        setFacts({
          paidMinor,
          refundableMinor:
            paidMinor === null || refundedMinor === null ? null : paidMinor - refundedMinor,
          items: sameDishesTogether(detail.lines.items),
        });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [orderReference, fetcher]);
  return facts;
}

/** How long a request has waited, in the largest whole unit that reads naturally. */
/** Owner 2026-11-04 walkthrough: eight of one dish read "8 × dish", not eight lines. */
function sameDishesTogether(
  items: readonly { readonly quantity: number | string; readonly name: string }[],
): readonly string[] {
  const quantities = new Map<string, number>();
  for (const item of items)
    quantities.set(item.name, (quantities.get(item.name) ?? 0) + Number(item.quantity));
  return [...quantities].map(([name, quantity]) => `${quantity} × ${name}`);
}
export function waitingText(requestedAt: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(requestedAt)) / 60_000));
  if (minutes < 60) return t("Waiting {count} min", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return t("Waiting {count} h", { count: hours });
  return t("Waiting {count} days", { count: Math.floor(hours / 24) });
}

/**
 * v15 batch 8: what goes back from the drawer when the request's payment was taken in cash at the
 * counter (whole nickels, as the server counts it), else null (a card or online payment).
 */
export const cashBackOf = (entry: RefundApprovalEntry): string | null =>
  entry.paymentMethod === "Cash" && entry.cashGivenBackMinor !== null
    ? formatCad(entry.cashGivenBackMinor)
    : null;

const person = (entry: RefundApprovalEntry) =>
  entry.requestedByYou ? t("You") : (entry.requesterName ?? t("The staff member who asked"));

/**
 * WP-2423 M14/M16 (DEC-OWNER-DEFAULTS-2026-11-06 items 2 and 3): a refund that needs no approval
 * and nobody has sent (a cashier asked for it). Whoever may send refunds sends it here with one
 * confirmation; a card-machine one is made on the machine and recorded on the payment page.
 */
export function NotSentCard({
  entry,
  csrf,
  canSend,
  onChanged,
}: {
  readonly entry: RefundApprovalEntry;
  readonly csrf: string;
  readonly canSend: boolean;
  readonly onChanged: () => void;
}) {
  const [done, setDone] = useState<string | null>(null);
  const paymentPage =
    "/app/operations/payments/" + (entry.paymentIntentReferences[0] ?? "") + "/refund";
  // Made at the store (card machine or cash drawer) and recorded on the payment page.
  const onMachine = entry.paymentMethod !== "Online";
  const cash = cashBackOf(entry);
  return (
    <li className="refund-approval-card">
      <header className="refund-approval-card__header">
        <h3>
          {t("Refund {amountMinor}", { amountMinor: formatCad(entry.amountMinor) })} ·{" "}
          <Link to={"/operations/orders/" + entry.orderReference}>
            {t("Order {orderNumber}", { orderNumber: entry.orderNumber })}
          </Link>
        </h3>
        {done === null ? (
          <p className="refund-approval-card__waiting">
            {cash !== null
              ? canSend
                ? t("Asked by {name}, waiting for you to give it back in cash", {
                    name: person(entry),
                  })
                : t("Asked by {name}, waiting for a manager or the owner to give it back in cash", {
                    name: person(entry),
                  })
              : canSend
                ? t("Asked by {name}, waiting for you to send", { name: person(entry) })
                : t("Asked by {name}, waiting for a manager or the owner to send", {
                    name: person(entry),
                  })}
          </p>
        ) : null}
      </header>
      <dl>
        <div>
          <dt>{t("Reason")}</dt>
          <dd>{describeRefundReason(entry.reasonCode)}</dd>
        </div>
        <div>
          <dt>{t("Asked by")}</dt>
          <dd>
            {person(entry)} · <SourceTime instant={entry.requestedAt} />
          </dd>
        </div>
        {entry.note !== null ? (
          <div>
            <dt>{t("Note")}</dt>
            <dd>{entry.note}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t("Status")}</dt>
          <dd>
            {done ??
              (cash !== null
                ? t("Recorded, not given back yet. The guest has not been refunded.")
                : t("Recorded, not sent yet. The guest has not been refunded."))}
          </dd>
        </div>
      </dl>
      {done !== null ? null : cash !== null ? (
        <p>
          {canSend
            ? t(
                "Paid in cash: give back {cash} from the drawer (the refund of {amount}, in whole nickels), then record it on the payment page.",
                { cash, amount: formatCad(entry.amountMinor) },
              )
            : t(
                "Paid in cash: a manager or the owner gives back {cash} from the drawer (the refund of {amount}, in whole nickels) and records it on the payment page.",
                { cash, amount: formatCad(entry.amountMinor) },
              )}
          {wordGap()}
          <Link to={paymentPage}>{t("Open the payment")}</Link>
        </p>
      ) : onMachine ? (
        <p>
          {t(
            "Paid on the store's card machine: refund it on the machine, then record it on the payment page.",
          )}
          {wordGap()}
          <Link to={paymentPage}>{t("Open the payment")}</Link>
        </p>
      ) : !canSend || entry.requestOperationReference === null ? (
        <p>{t("A manager or the owner sends it.")}</p>
      ) : (
        entry.paymentAttemptReferences.map((attempt) => (
          <RefundSendAction
            key={attempt}
            orderReference={entry.orderReference}
            requestReference={entry.requestReference}
            requestOperationReference={entry.requestOperationReference as string}
            paymentAttemptReference={attempt}
            preparedOperationReference={null}
            approvalReference={null}
            amountLabel={formatCad(entry.amountMinor)}
            csrf={csrf}
            onPending={() => undefined}
            onDone={(confirmation) => {
              setDone(confirmation);
              onChanged();
            }}
          />
        ))
      )}
    </li>
  );
}

/** One refund awaiting approval: who asked, why, and the in-person approval that sends it. */
export function ApprovalCard({
  entry,
  csrf,
  viewerVerifiedUntil,
  onViewerVerified,
  onChanged,
  fetcher,
  soleOperator,
}: {
  readonly entry: RefundApprovalEntry;
  readonly csrf: string;
  /** WP-2423 Q19: sole operator for the signed-in approver (null when not read). */
  readonly soleOperator: SoleOperatorStatus | null;
  /** The signed-in member's own verification, shared by every card (it belongs to the person). */
  readonly viewerVerifiedUntil: string | null;
  readonly onViewerVerified: (validUntil: string) => void;
  readonly onChanged: () => void;
  readonly fetcher?: typeof fetch | undefined;
}) {
  const client = useRef(createRefundApprovalClient(fetcher ?? fetch));
  // One approval identity per card: a retry reuses it, so the refund is never sent twice.
  const approvalReference = useRef(entry.approvalReference ?? serviceOperationReference());
  const pending = useRef<AbortController | null>(null);
  const [outcome, setOutcome] = useState<Outcome>({ kind: "Idle" });
  const requesterVerifiedUntil = entry.requestedByYou
    ? viewerVerifiedUntil
    : entry.requesterVerifiedUntil;
  const approverVerifiedUntil = viewerVerifiedUntil;
  const refunds = useRef(createOrdinaryRefundClient(fetcher ?? fetch));
  const facts = useOrderFacts(entry.orderReference, fetcher);
  // Owner 2026-10-25: the action asks for the code only when it is needed, then goes ahead.
  const openVerification = useRef<(() => void) | null>(null);
  const afterVerify = useRef<"approve" | "decline" | null>(null);
  const [declining, setDeclining] = useState(false);
  const polling = useRef<AbortController | null>(null);
  useEffect(() => () => polling.current?.abort(), []);
  /** After approval: read the request's progress until it is refunded (or give up quietly). */
  const follow = async () => {
    polling.current?.abort();
    const controller = new AbortController();
    polling.current = controller;
    let sent = false;
    for (let attempt = 0; attempt < pollLimit; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
      if (controller.signal.aborted) return;
      try {
        const progress = await refunds.current.progress(
          entry.orderReference,
          entry.requestReference,
          csrf,
          controller.signal,
        );
        if (progress === "Refunded") {
          setOutcome({ kind: "Sent", unknown: false, progress: "Refunded" });
          return;
        }
        // WP-2423 item 6: "Sent" only once the refund really went to the card provider.
        if (progress === "Sending" && !sent) {
          sent = true;
          setOutcome({ kind: "Sent", unknown: false, progress: "Sent" });
        }
      } catch {
        // Keep following; a read failure says nothing about the refund itself.
      }
    }
    if (!controller.signal.aborted)
      setOutcome({ kind: "Sent", unknown: false, progress: sent ? "StillPending" : "NotSent" });
  };
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    const risky = outcome.kind === "Busy" || (outcome.kind === "Failed" && outcome.retry);
    if (risky) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [outcome]);
  const who = person(entry);
  // One decline identity per card: a retry after an unknown result reuses it.
  const declineOperation = useRef(serviceOperationReference());
  const [declineReason, setDeclineReason] = useState<DeclineReason | "">("");
  // WP-2423 Q19: approving your own refund as sole operator needs an explicit confirmation.
  const sole = entry.soleOperatorApproval;
  const [confirmed, setConfirmed] = useState(false);
  const withdrawReasons: readonly DeclineReason[] = ["ENTERED_IN_ERROR", "CUSTOMER_WITHDREW"];
  const declineRefund = async () => {
    if (pending.current || declineReason === "") return;
    const controller = new AbortController();
    pending.current = controller;
    setOutcome({ kind: "Busy" });
    try {
      const result = await client.current.decline(
        {
          orderReference: entry.orderReference,
          requestReference: entry.requestReference,
          operationReference: declineOperation.current,
          reasonCode: declineReason,
          ...(sole ? { soleOperator: true } : {}),
        },
        csrf,
        controller.signal,
      );
      if (!controller.signal.aborted)
        setOutcome({ kind: "Declined", declinedAt: result.declinedAt });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (needsFullSignIn(error)) {
        setOutcome({ kind: "SignIn" });
        return;
      }
      const code = error instanceof RefundApprovalClientError ? error.code : "OutcomeUnknown";
      setOutcome({
        kind: "Failed",
        retry: false,
        message:
          code === "AlreadyPrepared"
            ? t("This refund was already sent, so it can no longer be declined. Refresh the list.")
            : code === "DishesStopped"
              ? t(
                  "The kitchen and the counter already left this refund's dishes out, so it can't be declined. Send it from Approvals.",
                )
              : code === "AlreadyDeclined"
                ? t("This refund was already declined. Refresh the list.")
                : code === "SamePerson"
                  ? t("You asked for this refund. Another owner or finance member must decide.")
                  : code === "NeedsReverification"
                    ? t("Confirm it is you with your authenticator code, then decline.")
                    : code === "NotPermitted"
                      ? t(
                          "Only an owner or finance member who didn't ask for this refund can decline it.",
                        )
                      : code === "Denied"
                        ? t("Your session has ended. Sign in again, then decline.")
                        : code === "Refused"
                          ? t(
                              "This decline was refused just now. Nothing was declined. Sign out and in, then try again; if it is still refused, ask the owner to check your role.",
                            )
                          : code === "Unavailable"
                            ? t(
                                "Couldn't decline just now. Nothing was declined. Press Decline again.",
                              )
                            : t(
                                "Result unknown. Decline again with the same reason — it is recorded once.",
                              ),
      });
    } finally {
      pending.current = null;
    }
  };
  const approve = async () => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setOutcome({ kind: "Busy" });
    try {
      const result = await client.current.approve(
        {
          orderReference: entry.orderReference,
          requestReference: entry.requestReference,
          approvalReference: approvalReference.current,
          ...(sole ? { soleOperator: true } : {}),
        },
        csrf,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (result.payments.every((payment) => payment.state === "RecordOnCardMachine")) {
        setOutcome({ kind: "OnMachine" });
        return;
      }
      const unknown = result.payments.some((payment) => payment.state === "ResultUnknown");
      setOutcome({ kind: "Sent", unknown, progress: "Sending" });
      if (!unknown) void follow();
    } catch (error) {
      if (controller.signal.aborted) return;
      if (needsFullSignIn(error)) {
        setOutcome({ kind: "SignIn" });
        return;
      }
      const code = error instanceof RefundApprovalClientError ? error.code : "OutcomeUnknown";
      const party = error instanceof RefundApprovalClientError ? error.party : null;
      setOutcome({
        kind: "Failed",
        retry: code === "OutcomeUnknown" || code === "Unavailable",
        message:
          code === "NeedsReverification"
            ? party === "Requester"
              ? t(
                  "{who} must confirm it is them again (their verification is older than 15 minutes). Ask them to verify, then approve.",
                  { who: who },
                )
              : party === "Approver"
                ? t("Confirm it is you with your authenticator code, then approve.")
                : t(
                    "You and {who} must both confirm with an authenticator code again, then approve.",
                    { who: who },
                  )
            : code === "SoleOperatorNotInEffect"
              ? t(
                  "Someone else now also holds refund approval at this store, so they must approve this refund. See Sole operator in Store setup.",
                )
              : code === "SamePerson"
                ? t("You asked for this refund. Another owner or finance member must approve it.")
                : code === "Changed" || code === "AlreadyDeclined" || code === "AlreadyPrepared"
                  ? code === "AlreadyDeclined"
                    ? t("This refund was declined. Refresh the list.")
                    : t("This refund changed since it was shown. Refresh the list.")
                  : code === "NotPermitted"
                    ? t(
                        "Only an owner or finance member who didn't ask for this refund can approve it.",
                      )
                    : code === "RequesterNotEligible"
                      ? t(
                          "{who} can no longer request refunds at this store. Ask a store manager to request it again.",
                          { who: who },
                        )
                      : code === "Denied"
                        ? t("Your session has ended. Sign in again, then approve.")
                        : code === "Refused"
                          ? t(
                              "This approval was refused just now. Nothing was approved and nothing was sent. Sign out and in, then try again; if it is still refused, ask the owner to check your role.",
                            )
                          : code === "Unavailable"
                            ? t(
                                "Couldn't approve just now. Nothing was approved or sent, and the guest has not been refunded. Press Approve and refund again.",
                              )
                            : t(
                                "Result unknown. Approve again to retry the same approval — it will not refund twice.",
                              ),
      });
    } finally {
      pending.current = null;
    }
  };
  const approverCurrent =
    approverVerifiedUntil !== null && Date.parse(approverVerifiedUntil) > Date.now();
  const requesterCurrent =
    requesterVerifiedUntil !== null && Date.parse(requesterVerifiedUntil) > Date.now();
  const busy = outcome.kind === "Busy";
  // WP-2423 item 4: a card-machine refund is made on the store's machine once approved.
  // b12: a counter cash payment is recorded on the payment page like a card-machine one.
  const onMachine = entry.paymentMethod !== "Online";
  // v15 batch 8: a counter cash payment goes back in cash from the drawer, never on the machine.
  const cash = cashBackOf(entry);
  const machineApproved = onMachine && (entry.state === "Approved" || outcome.kind === "OnMachine");
  // Owner 2026-11-04 walkthrough: once decided, "waiting" and "approve before" are no longer true.
  const decided = outcome.kind === "Sent" || outcome.kind === "Declined" || machineApproved;
  const paymentDetail = "/app/operations/payments/" + (entry.paymentIntentReferences[0] ?? "");
  const paymentPage = paymentDetail + "/refund";
  return (
    <li className="refund-approval-card">
      <header className="refund-approval-card__header">
        <h3>
          {t("Refund {amountMinor}", { amountMinor: formatCad(entry.amountMinor) })} ·{" "}
          <Link to={"/operations/orders/" + entry.orderReference}>
            {t("Order {orderNumber}", { orderNumber: entry.orderNumber })}
          </Link>
        </h3>
        {decided ? null : (
          <p className="refund-approval-card__waiting">
            {waitingText(entry.requestedAt, Date.now())}
          </p>
        )}
      </header>
      <dl>
        <div>
          <dt>{t("Reason")}</dt>
          <dd>{describeRefundReason(entry.reasonCode)}</dd>
        </div>
        <div>
          <dt>{t("Asked by")}</dt>
          <dd>
            {who} · <SourceTime instant={entry.requestedAt} />
          </dd>
        </div>
        <div>
          <dt>{t("Paid with")}</dt>
          <dd>
            {cash !== null
              ? t("Cash at the counter")
              : onMachine
                ? t("Store card machine")
                : t("Online card")}
          </dd>
        </div>
        {facts?.paidMinor == null ? null : (
          <div>
            <dt>{t("Paid")}</dt>
            <dd>{formatCad(facts.paidMinor.toString())}</dd>
          </div>
        )}
        {decided || facts?.refundableMinor == null ? null : (
          <div>
            <dt>{t("Still refundable")}</dt>
            <dd>{formatCad(facts.refundableMinor.toString())}</dd>
          </div>
        )}
        {facts === null || facts.items.length === 0 ? null : (
          <div>
            <dt>{t("Items on the order")}</dt>
            <dd>{facts.items.join(listSeparator())}</dd>
          </div>
        )}
        {entry.note !== null ? (
          <div>
            <dt>{t("Note from {value}", { value: who === t("You") ? t("you") : who })}</dt>
            <dd>{entry.note}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t("Why approval is needed")}</dt>
          <dd>
            {entry.escalationReasons.length === 0
              ? t("Approved request still being sent")
              : entry.escalationReasons.map((reason) => escalationReasonLabel[reason]).join("; ")}
          </dd>
        </div>
        <div>
          <dt>{t("Status")}</dt>
          <dd>
            {outcome.kind === "Declined"
              ? t("Declined — nothing was refunded")
              : machineApproved
                ? cash !== null
                  ? t("Approved — give back {cash} in cash, then record it", { cash })
                  : t("Approved — refund it on the store's card machine, then record it")
                : outcome.kind === "Sent"
                  ? outcome.unknown
                    ? t("Approved — sending result unknown")
                    : outcome.progress === "Refunded"
                      ? t("Refunded")
                      : outcome.progress === "Sent" || outcome.progress === "StillPending"
                        ? t("Approved — sent, waiting for the card provider's answer")
                        : outcome.progress === "NotSent"
                          ? t("Approved — not sent yet")
                          : t("Approved — sending to the card provider")
                  : entry.state === "Approved"
                    ? t("Approved — sending not finished")
                    : t("Waiting for approval")}
          </dd>
        </div>
      </dl>
      {entry.canApprove &&
      !entry.requestedByYou &&
      !sole &&
      !decided &&
      entry.state === "AwaitingApproval" ? (
        // Owner 2026-10-25: the requester's check in plain words.
        <p className="refund-approval-card__requester">
          {requesterCurrent && requesterVerifiedUntil !== null
            ? // b12: one sentence per language, with its own punctuation around the time.
              t("{who} has confirmed it is them; approve before {time}.", { who, time: "\u0000" })
                .split("\u0000")
                .map((part, index) => (
                  <Fragment key={index}>
                    {index > 0 ? <SourceTime instant={requesterVerifiedUntil} /> : null}
                    {part}
                  </Fragment>
                ))
            : t(
                "{who} needs to confirm it is them again (authenticator code on their own screen) before you can approve.",
                { who: who },
              )}
        </p>
      ) : null}
      {sole && outcome.kind !== "Sent" && outcome.kind !== "Declined" ? (
        <div className="sole-operator-confirm">
          <p>
            {t(
              "You asked for this refund and you are the only person who can approve refunds at this store (sole operator). Check it before approving it yourself: order {orderNumber}, {amountMinor}, {reasonCode}. It will be recorded as approved by you alone and shown at day-end settlement.",
              {
                orderNumber: entry.orderNumber,
                amountMinor: formatCad(entry.amountMinor),
                reasonCode: describeRefundReason(entry.reasonCode),
              },
            )}
          </p>
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              disabled={busy}
              onChange={(event) => setConfirmed(event.currentTarget.checked)}
            />{" "}
            {t("I checked this refund and approve it on my own")}
          </label>
        </div>
      ) : null}
      {entry.requestedByYou && !sole && entry.state === "AwaitingApproval" ? (
        <p>
          {soleOperator === "OtherApprovers"
            ? t(
                "Someone else holds refund approval at this store, so they must approve your request.",
              )
            : t("An owner or finance member who did not ask for this refund must approve it.")}
        </p>
      ) : null}
      {entry.requestedByYou && !sole && outcome.kind !== "Sent" ? (
        <StepUpVerification
          purpose="RefundRequest"
          csrf={csrf}
          verifiedUntil={viewerVerifiedUntil}
          onVerified={onViewerVerified}
          loadServerStatus={false}
          label={t("Verify for the owner's approval")}
          fetcher={fetcher}
        />
      ) : null}
      {entry.canApprove ? (
        <StepUpVerification
          purpose="RefundApproval"
          csrf={csrf}
          verifiedUntil={viewerVerifiedUntil}
          onVerified={(validUntil) => {
            onViewerVerified(validUntil);
            const next = afterVerify.current;
            afterVerify.current = null;
            if (next === "approve") void approve();
            else if (next === "decline") void declineRefund();
          }}
          loadServerStatus={false}
          label={t("Verify to approve")}
          fetcher={fetcher}
          mode="dialog"
          openRef={openVerification}
        />
      ) : null}
      {entry.canApprove &&
      !machineApproved &&
      outcome.kind !== "Declined" &&
      !(outcome.kind === "Sent" && !outcome.unknown && outcome.progress !== "NotSent") ? (
        <div className="card-actions">
          <button
            type="button"
            data-variant="primary"
            disabled={busy || (sole && !confirmed)}
            onClick={() => {
              if (approverCurrent) void approve();
              else {
                afterVerify.current = "approve";
                openVerification.current?.();
              }
            }}
          >
            {busy
              ? t("Approving…")
              : sole && entry.state === "AwaitingApproval" && outcome.kind === "Idle"
                ? t("Approve my own refund of {amountMinor}", {
                    amountMinor: formatCad(entry.amountMinor),
                  })
                : outcome.kind === "Sent"
                  ? t("Retry sending the same refund")
                  : outcome.kind === "Failed" && outcome.retry
                    ? t("Retry same approval")
                    : entry.state === "Approved"
                      ? t("Send approved refund")
                      : cash !== null
                        ? t("Approve giving back {cash} in cash", { cash })
                        : onMachine
                          ? t("Approve card machine refund of {amountMinor}", {
                              amountMinor: formatCad(entry.amountMinor),
                            })
                          : t("Approve and refund {amountMinor}", {
                              amountMinor: formatCad(entry.amountMinor),
                            })}
          </button>
          {entry.state === "AwaitingApproval" && outcome.kind !== "Sent" && !declining ? (
            <button type="button" disabled={busy} onClick={() => setDeclining(true)}>
              {sole ? t("Withdraw…") : t("Decline…")}
            </button>
          ) : null}
        </div>
      ) : null}
      {entry.canApprove &&
      declining &&
      entry.state === "AwaitingApproval" &&
      outcome.kind !== "Sent" &&
      outcome.kind !== "Declined" ? (
        <form
          className="card-actions refund-decline"
          onSubmit={(event) => {
            event.preventDefault();
            if (declineReason === "") return;
            if (approverCurrent) void declineRefund();
            else {
              afterVerify.current = "decline";
              openVerification.current?.();
            }
          }}
        >
          <label htmlFor={"decline-reason-" + entry.requestReference}>
            {sole ? t("Withdraw reason") : t("Decline reason")}
          </label>
          <select
            id={"decline-reason-" + entry.requestReference}
            required
            value={declineReason}
            disabled={busy}
            onChange={(event) => setDeclineReason(event.currentTarget.value as DeclineReason | "")}
          >
            <option value="">{t("Select a reason")}</option>
            {(sole ? withdrawReasons : declineReasons).map((code) => (
              <option key={code} value={code}>
                {declineReasonLabel[code]}
              </option>
            ))}
          </select>
          <button type="submit" data-variant="destructive" disabled={busy || declineReason === ""}>
            {sole ? t("Withdraw my request") : t("Decline refund")}
          </button>
          <button type="button" disabled={busy} onClick={() => setDeclining(false)}>
            {t("Cancel")}
          </button>
        </form>
      ) : null}
      {outcome.kind === "Declined" ? (
        <div role="status">
          <p>
            {t("Declined")} <SourceTime instant={outcome.declinedAt} />
            {t(
              ". Nothing was refunded and the request no longer counts toward this order; {value} can see why.",
              { value: who === t("You") ? t("you") : who },
            )}
          </p>
          <button type="button" onClick={onChanged}>
            {t("Refresh list")}
          </button>
        </div>
      ) : null}
      {!entry.canApprove && !entry.requestedByYou ? (
        <p>
          {t("Only an owner or finance member who did not ask for this refund can approve it.")}
        </p>
      ) : null}
      <ApprovalFailureNotice outcome={outcome} csrf={csrf} fetcher={fetcher} />
      {machineApproved && cash !== null ? (
        <div role="status">
          <p>
            {t(
              "Approved. Give back {cash} in cash from the drawer (the refund of {amountMinor}, in whole nickels), then record it on the payment page. It counts on the day it is given back.",
              { cash, amountMinor: formatCad(entry.amountMinor) },
            )}
          </p>
          <Link to={paymentDetail}>{t("Record the cash given back")}</Link>
        </div>
      ) : machineApproved ? (
        <div role="status">
          <p>
            {t(
              "Approved. Refund {amountMinor} on the store's card machine to the card the customer paid with, then record it on the payment page with the slip reference. The refund counts on the day it is made on the machine.",
              { amountMinor: formatCad(entry.amountMinor) },
            )}
          </p>
          {/* v15 2026-10-17: the payment page lists it with its record action straight away. */}
          <Link to={paymentDetail}>{t("Record the card machine refund")}</Link>
        </div>
      ) : null}
      {outcome.kind === "Sent" ? (
        <div role="status">
          <p>
            {outcome.unknown
              ? t(
                  "Approved, but sending was not confirmed. Retry sending: the same refund is reused and the customer is never refunded twice.",
                )
              : outcome.progress === "Refunded"
                ? t("Refunded to the customer's original payment method.")
                : outcome.progress === "StillPending"
                  ? t(
                      "Sent — the card provider has not answered yet. The amount stays set aside until it answers; open the payment to check its answer.",
                    )
                  : outcome.progress === "Sent"
                    ? t("Sent — waiting for the card provider's answer.")
                    : outcome.progress === "NotSent"
                      ? t(
                          "Approved, but the refund has not been sent yet. Retry sending: the same refund is reused and the customer is never refunded twice.",
                        )
                      : t("Approved. Sending the refund to the card provider…")}
          </p>
          {outcome.progress === "StillPending" ? (
            <Link to={paymentPage}>{t("Open the payment to check its answer")}</Link>
          ) : null}
          <button type="button" onClick={onChanged}>
            {t("Refresh list")}
          </button>
        </div>
      ) : null}
    </li>
  );
}

/** WP-2423 M07: the staff-role read on Approvals; an outage is never shown as "no access". */
export type StaffRoleRead =
  | { readonly state: "Loading" }
  | { readonly state: "Ready"; readonly requests: readonly StaffRoleRequestView[] }
  | { readonly state: "Denied" }
  | { readonly state: "Unavailable" };

/**
 * WP-2423 M07: staff roles waiting for the signed-in person — another person's request they may
 * decide, or their own they may approve alone now (sole operator). Each row opens the person's
 * page, where the decision is made. A refused read is Denied; any other failure is Unavailable.
 */
export function useStaffRoleRequests(
  csrf: string,
  refresh: number,
  fetcher?: typeof fetch,
): StaffRoleRead {
  const [read, setRead] = useState<StaffRoleRead>({ state: "Loading" });
  useEffect(() => {
    let current = true;
    setRead({ state: "Loading" });
    void createStaffPageClient(csrf, fetcher ?? fetch)
      .roleRequests()
      .then((requests) => {
        if (current) setRead({ state: "Ready", requests });
      })
      .catch((error: unknown) => {
        if (!current) return;
        setRead(
          error instanceof StaffPageError && error.code === "PermissionDenied"
            ? { state: "Denied" }
            : { state: "Unavailable" },
        );
      });
    return () => {
      current = false;
    };
  }, [csrf, refresh, fetcher]);
  return read;
}

/**
 * WP-2423 M07: the staff-role part of Approvals. With refund approval the refund section carries
 * the page's loading and empty states, so only waiting roles or a failed read show here. Without
 * refund approval (a Store Manager who approves roles) this section is the page: loading, a
 * failed read with a retry, "Nothing to approve", or the waiting roles.
 */
export function StaffRoleRequestsSection({
  read,
  refundsDenied,
  onRetry,
  othersWaiting = 0,
}: {
  readonly read: StaffRoleRead;
  readonly refundsDenied: boolean;
  readonly onRetry: () => void;
  /** WP-2423 role presets: role changes shown above; "Nothing to approve" only when none. */
  readonly othersWaiting?: number;
}) {
  if (read.state === "Denied") return null;
  if (read.state === "Unavailable")
    return (
      <StatePanel
        heading={t("Staff roles waiting for approval could not be loaded")}
        tone="error"
        status
      >
        <p>{t("Check your connection, then try again.")}</p>
        <button type="button" onClick={onRetry}>
          {t("Try again")}
        </button>
      </StatePanel>
    );
  if (read.state === "Loading")
    return refundsDenied ? (
      <StatePanel heading={t("Loading approvals")} status>
        <p>{t("Checking staff roles waiting for approval…")}</p>
      </StatePanel>
    ) : null;
  if (read.requests.length === 0)
    return refundsDenied && othersWaiting === 0 ? (
      <StatePanel heading={t("Nothing to approve")} status>
        <p>{t("No staff role is waiting for your approval.")}</p>
      </StatePanel>
    ) : null;
  return (
    <section aria-labelledby="role-approvals-heading" className="role-approvals">
      <h2 id="role-approvals-heading">{t("Staff roles waiting for you")}</h2>
      <ul className="role-approval-list">
        {read.requests.map((item) => (
          <li key={item.actorReference + ":" + item.roleName + ":" + item.requestedAt}>
            <strong>{item.person}</strong> · {systemText(item.roleName)}
            {item.scope === "Brand" ? t(" (all Stores of the Brand)") : ""} ·{" "}
            {item.action === "ApproveAlone"
              ? t("asked by you, you may approve it on your own")
              : t("asked by {name}", { name: item.requestedBy })}{" "}
            <StaffTime instant={item.requestedAt} /> ·{" "}
            <Link to={"/app/organization/users/" + item.actorReference}>
              {t("Open their page")}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** WP-2423 role presets: the role-change read on Approvals; an outage is never "no access". */
export type RoleChangesRead =
  | { readonly state: "Loading" }
  | { readonly state: "Ready"; readonly changes: readonly RoleChangeWaitingView[] }
  | { readonly state: "Denied" }
  | { readonly state: "Unavailable" };
export function useRoleChangesWaiting(
  csrf: string,
  refresh: number,
  fetcher?: typeof fetch,
): RoleChangesRead {
  const [read, setRead] = useState<RoleChangesRead>({ state: "Loading" });
  useEffect(() => {
    let current = true;
    setRead({ state: "Loading" });
    void createRoleAdministrationPageClient(csrf, fetcher ?? fetch)
      .waiting()
      .then((changes) => {
        if (current) setRead({ state: "Ready", changes });
      })
      .catch((error: unknown) => {
        if (!current) return;
        setRead(
          error instanceof RoleAdministrationPageError && error.code === "PermissionDenied"
            ? { state: "Denied" }
            : { state: "Unavailable" },
        );
      });
    return () => {
      current = false;
    };
  }, [csrf, refresh, fetcher]);
  return read;
}
/**
 * Batch 80 (v15 b79 live): what a waiting role change alters. Permissions it adds or removes, and
 * whether it renames the role or rewrites its description, so a description-only change does not
 * read "adds 0, removes 0".
 */
export function roleChangeWaitingSummary(item: RoleChangeWaitingView): string {
  const parts = [
    ...(item.added > 0 || item.removed > 0 || (!item.nameChanged && !item.descriptionChanged)
      ? [t("adds {added}, removes {removed}", { added: item.added, removed: item.removed })]
      : []),
    ...(item.nameChanged === true ? [t("name changed")] : []),
    ...(item.descriptionChanged === true ? [t("description changed")] : []),
  ];
  return parts.join(listSeparator());
}
/**
 * WP-2423 role presets: role changes waiting for the signed-in person — another person's change
 * to approve, their own to approve alone (sole operator), or an approved one to turn on. Each row
 * opens the role, where the decision is made.
 */
export function RoleChangesSection({
  read,
  onRetry,
}: {
  readonly read: RoleChangesRead;
  readonly onRetry: () => void;
}) {
  if (read.state === "Denied" || read.state === "Loading") return null;
  if (read.state === "Unavailable")
    return (
      <StatePanel
        heading={t("Role changes waiting for approval could not be loaded")}
        tone="error"
        status
      >
        <p>{t("Check your connection, then try again.")}</p>
        <button type="button" onClick={onRetry}>
          {t("Try again")}
        </button>
      </StatePanel>
    );
  if (read.changes.length === 0) return null;
  return (
    <section aria-labelledby="role-changes-heading" className="role-approvals">
      <h2 id="role-changes-heading">{t("Role changes waiting for you")}</h2>
      <ul className="role-approval-list">
        {read.changes.map((item) => (
          <li key={item.roleReference}>
            <strong>{systemText(item.name)}</strong>
            {item.scope === "Brand" ? t(" (all Stores of the Brand)") : ""} ·{" "}
            {roleChangeWaitingSummary(item)} ·{" "}
            {item.action === "ApproveAlone"
              ? t("sent by you, you may approve it on your own")
              : item.action === "TurnOn"
                ? t("approved, waiting to be turned on")
                : t("sent by {name}", { name: item.by })}{" "}
            <StaffTime instant={item.at} /> ·{" "}
            {/* Batch 80: "Open" is 未解决 (a status) in Chinese; the role list says View. */}
            <Link to={"/app/organization/roles/" + item.roleReference}>{t("View")}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * WP-2423 Q5 (Section 88 APPROVAL-INBOX, /app/approvals): refunds at the selected Store that need
 * an Owner/Finance approval. Approval happens in person: both people confirm it is them with
 * their authenticator code (valid 15 minutes), then the refund is sent at once.
 */
export function RefundApprovalsPage({
  csrf,
  storeLabel,
  storeReference,
  fetcher,
}: {
  readonly csrf: string;
  readonly storeLabel: string;
  readonly storeReference: string;
  readonly fetcher?: typeof fetch | undefined;
}) {
  const client = useRef(createRefundApprovalClient(fetcher ?? fetch));
  const [view, setView] = useState<View | null>(null);
  const [state, setState] = useState<"Loading" | "Ready" | "Denied" | "Unavailable">("Loading");
  const [refresh, setRefresh] = useState(0);
  // The signed-in member's verification, read once from the server and shared by every card.
  const [viewerVerifiedUntil, setViewerVerifiedUntil] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void client.current
      .stepUpStatus(controller.signal)
      .then((until) => {
        if (!controller.signal.aborted) setViewerVerifiedUntil(until);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [refresh]);
  const reload = useCallback(() => setRefresh((value) => value + 1), []);
  const roleRequests = useStaffRoleRequests(csrf, refresh, fetcher);
  const roleChanges = useRoleChangesWaiting(csrf, refresh, fetcher);
  useEffect(() => {
    const controller = new AbortController();
    setState("Loading");
    void client.current
      .approvals(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        setView(value);
        setState("Ready");
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState(
          error instanceof RefundApprovalClientError && error.code === "Denied"
            ? "Denied"
            : "Unavailable",
        );
      });
    return () => controller.abort();
  }, [refresh]);
  return (
    <WorkspacePage
      className="approvals-page"
      title={t("Approvals")}
      meta={storeLabel}
      // Batch 63 (F22/F24): the one shared stamp in the header, as on Orders.
      status={view === null ? null : <Freshness status="Fresh" at={view.observedAt} />}
      actions={
        <button type="button" disabled={state === "Loading"} onClick={reload}>
          {t("Refresh")}
        </button>
      }
    >
      <RoleChangesSection read={roleChanges} onRetry={reload} />
      <StaffRoleRequestsSection
        read={roleRequests}
        refundsDenied={state === "Denied"}
        onRetry={reload}
        othersWaiting={roleChanges.state === "Ready" ? roleChanges.changes.length : 0}
      />
      {/* A role approver without refund approval (a Store Manager) sees only the staff roles. */}
      {state === "Denied" &&
      (roleRequests.state !== "Denied" || roleChanges.state !== "Denied") ? null : (
        <section aria-labelledby="refund-approvals-heading" data-screen-id="APPROVAL-INBOX">
          {/* Batch 63 (F22): a 16/600 section label under the page's 28/600 title. */}
          <h2 id="refund-approvals-heading" className="approvals-page__section">
            {t("Refunds awaiting approval")}
          </h2>
          {/* Owner 2026-10-25: one line; the rule itself behind "Why approval?". Batch 40: not
              for someone refused it. */}
          {state === "Denied" ? null : (
            <details className="approvals-why">
              <summary>
                {sentences(t("Large or late refunds need a second person."), t("Why approval?"))}
              </summary>
              <p>
                {t(
                  "Refunds above $100 for an order, from an earlier business day or more than 24 hours after payment need an owner or finance member who did not ask for them. Approve in person: both of you confirm with your authenticator code, then the refund is sent.",
                )}
              </p>
            </details>
          )}
          {state === "Loading" ? (
            <StatePanel heading={t("Loading refunds")} status>
              <p>{t("Checking refunds awaiting approval…")}</p>
            </StatePanel>
          ) : state === "Denied" ? (
            <StatePanel heading={noAccessHeading} tone="error" status>
              <NoAccessNotice />
            </StatePanel>
          ) : state === "Unavailable" ? (
            <StatePanel heading={t("Refunds could not be loaded")} tone="error" status>
              <p>{t("Check your connection, then refresh.")}</p>
            </StatePanel>
          ) : view && view.entries.length === 0 ? (
            <StatePanel heading={t("Nothing to approve")} status>
              <p>{t("No refund at this store is waiting for approval.")}</p>
            </StatePanel>
          ) : view ? (
            <>
              <ul className="refund-approval-list">
                {view.entries.map((entry) =>
                  entry.state === "NotSent" ? (
                    <NotSentCard
                      key={entry.requestReference}
                      entry={entry}
                      csrf={csrf}
                      canSend={view.canSend}
                      onChanged={reload}
                    />
                  ) : (
                    <ApprovalCard
                      key={entry.requestReference + ":" + (entry.approvalReference ?? "")}
                      entry={entry}
                      csrf={csrf}
                      viewerVerifiedUntil={viewerVerifiedUntil}
                      onViewerVerified={setViewerVerifiedUntil}
                      onChanged={reload}
                      fetcher={fetcher}
                      soleOperator={view.soleOperator}
                    />
                  ),
                )}
              </ul>
            </>
          ) : null}
        </section>
      )}
      {/* Owner 2026-10-25: the sole-operator setting lives with the Store's settings. Batch 40:
          setup guidance only for someone who approves refunds here. */}
      {state === "Denied" ? null : (
        <p className="approvals-sole-link">
          {t("Sole operator (approving your own refunds) is set in")}
          {wordGap()}
          <Link
            to={
              "/app/organization/stores/" + storeReference + "/setup?section=access#sole-operator"
            }
          >
            {t("Store setup, Permissions and safety")}
          </Link>
          {t(".")}
        </p>
      )}
    </WorkspacePage>
  );
}
