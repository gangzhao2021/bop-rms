/** Merchant BFF routes: dining sessions, tables, table QR, order progress, serving and closing. Registered by createMerchantBffRouter (merchant-bff.ts). */
import { GuestTableStartOffError } from "./merchant-dining-guest-table-start.js";
import { DiningSessionStartPausedError } from "./merchant-dining-session-start.js";
import {
  cookie,
  denied,
  exactHeader,
  failed,
  NO_STORE,
  noteFailure,
  sameOriginMutation,
} from "./merchant-bff-http.js";
import type { MerchantBffRouterOptions } from "./merchant-bff-contract.js";
import { tableClosePlanResponse } from "./merchant-dining-table-close-plan-response.js";
import { DiningServeReadyError } from "./merchant-dining-serve-ready-command.js";
import { diningServeChangedCode, diningServeInvalidCode } from "./merchant-dining-serve-command.js";
import { isMerchantRefusal, merchantFailureCode } from "./merchant-failure.js";
import { retryTransactionConflict } from "./transaction-conflict-retry.js";
import { DiningClosingError } from "@rms/dining";
import { DiningCheckoutAlreadyPaidError } from "./merchant-dining-closing-command.js";
import type { Response, Router } from "express";
import { DiningTableCheckoutError } from "./merchant-dining-table-checkout.js";
import { MerchantDiningHeldRoundError } from "./merchant-dining-held-round.js";
import { MerchantDiningTableCartError } from "./merchant-dining-table-cart.js";
import { MerchantDiningChaseError } from "./merchant-dining-chase.js";
import { MerchantDiningPartySizeError } from "./merchant-dining-party-size.js";
import { MerchantDiningTableMoveError } from "./merchant-dining-table-move.js";
import { MerchantDiningTableMergeError } from "./merchant-dining-table-merge.js";
import { MerchantDiningTeaChargeError } from "./merchant-dining-tea-charge.js";

/** WP-2423: the order progress reply (exported so acceptance reads the wire form). */
export function orderProgressResponse(
  current: NonNullable<
    Awaited<ReturnType<NonNullable<MerchantBffRouterOptions["diningOrderProgress"]>>>
  >,
) {
  return {
    orderReference: current.orderReference,
    tableLabel: current.tableLabel,
    diningSessionReference: current.diningSessionReference,
    sessionPhase: current.sessionPhase,
    closureStatus: current.closureStatus,
    closureVersion: current.closureVersion,
    currentOrderVersion: current.currentOrderVersion,
    sessionVersion: current.sessionVersion,
    tableAssignmentVersion: current.tableAssignmentVersion,
    orderVersion: current.orderVersion,
    phase: current.phase,
    observedAt: current.observedAt,
    // WP-2423 item 8 ⑦: whether servers may chase a dish here.
    chaseDish: current.chaseDish,
    items: current.items.map((item) => ({
      orderItemReference: item.orderItemReference,
      orderBatchReference: item.orderBatchReference,
      displayName: item.displayName,
      batchSequence: item.batchSequence,
      itemOrdinal: item.itemOrdinal,
      phase: item.phase,
      orderedQuantity: item.orderedQuantity,
      deliveredQuantity: item.deliveredQuantity,
      remainingQuantity: item.remainingQuantity,
      itemServiceVersion: item.itemServiceVersion,
      // WP-2423 (2026-10-18): portions the kitchen is making again.
      remakingQuantity: item.remakingQuantity,
      // WP-2423 (v15 2026-10-16): options and the customer's note, so identical lines
      // ("Cup 3") can be told apart when serving. Absent when they could not be read.
      ...("options" in item
        ? {
            options: item.options.map((option) => ({
              name: option.name,
              quantity: option.quantity,
            })),
            customerNote: item.customerNote,
          }
        : {}),
      // WP-2423 item 8 ⑥ part 4: a combo's dishes, each served on its own (v15 2026-10-29:
      // the reply left them out, so a combo was served only as a whole).
      ...("chase" in item && item.chase !== undefined
        ? { chase: { count: item.chase.count, lastChasedAt: item.chase.lastChasedAt } }
        : {}),
      ...("comboParts" in item && item.comboParts !== undefined
        ? {
            comboParts: item.comboParts.map((part) => ({
              optionReference: part.optionReference,
              nameZh: part.nameZh,
              name: part.name,
              done: part.done,
              served: part.served,
            })),
          }
        : {}),
    })),
  };
}

function heldRoundFailure(response: Response, error: unknown) {
  noteFailure(response, error);
  if (!(error instanceof MerchantDiningHeldRoundError)) {
    failed(response, error);
    return;
  }
  const status =
    error.code === "HELD_ROUND_INPUT_INVALID"
      ? 400
      : error.code === "HELD_ROUND_PERMISSION_DENIED"
        ? 403
        : error.code === "HELD_ROUND_UNAVAILABLE"
          ? 503
          : 409;
  response.status(status).set("Cache-Control", NO_STORE).json({ error: error.code.toLowerCase() });
}

/** WP-2423 shared-table-checkout (c): the table cart's refusals, each with its own wording. */
function tableCartFailure(response: Response, error: unknown) {
  noteFailure(response, error);
  if (!(error instanceof MerchantDiningTableCartError)) {
    failed(response, error);
    return;
  }
  const status =
    error.code === "DINING_TABLE_CART_INPUT_INVALID"
      ? 400
      : error.code === "DINING_TABLE_CART_DENIED"
        ? 403
        : error.code === "DINING_TABLE_CART_UNAVAILABLE"
          ? 503
          : 409;
  response.status(status).set("Cache-Control", NO_STORE).json({ error: error.code.toLowerCase() });
}

export function installMerchantDiningRoutes(
  router: Router,
  options: MerchantBffRouterOptions,
): void {
  router.post("/dining/sessions/join-state", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningJoinState) {
      response.status(503).json({ error: "dining_join_state_unavailable" });
      return;
    }
    void options
      .diningJoinState({ sessionCookie, csrf, query: request.body })
      .then((r) =>
        response.json({
          diningSessionReference: r.diningSessionReference,
          tableReference: r.tableReference,
          sessionVersion: r.sessionVersion,
          tableAssignmentVersion: r.tableAssignmentVersion,
          capabilityVersion: r.capabilityVersion,
          generation: r.generation,
          joinKind: r.joinKind,
        }),
      )
      .catch((error: unknown) => {
        // Batch 48: the table is paying its bill, so no one new joins and no new code is made.
        if (merchantFailureCode(error) === "DINING_JOIN_STATE_CHECKING_OUT") {
          response
            .status(409)
            .set("Cache-Control", NO_STORE)
            .json({ error: "dining_join_table_checking_out" });
          return;
        }
        failed(response, error);
      });
  });
  // WP-2423 item 8 ⑤ decisions 5–7: a guest round waiting for staff — send it or cancel it.
  router.post("/dining/held-round", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningHeldRound) {
      response.status(503).json({ error: "dining_held_round_unavailable" });
      return;
    }
    void options
      .diningHeldRound({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => heldRoundFailure(response, error));
  });
  // WP-2423 item 8 ⑤ decision 5: the Store's "a new phone's first round waits for staff".
  // WP-2423 item 8 ⑦ DEC-STORE-FEATURES: chase a dish not yet served.
  router.post("/dining/chase", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningChase) {
      response.status(503).json({ error: "dining_chase_unavailable" });
      return;
    }
    void options
      .diningChase({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (!(error instanceof MerchantDiningChaseError)) {
          failed(response, error);
          return;
        }
        response.set("Cache-Control", NO_STORE);
        if (error.code === "DINING_CHASE_TOO_SOON" && error.retryAt !== null) {
          const seconds = Math.max(1, Math.ceil((Date.parse(error.retryAt) - Date.now()) / 1000));
          response
            .status(429)
            .set("Retry-After", String(seconds))
            .json({ error: "dining_chase_too_soon", retryAt: error.retryAt });
          return;
        }
        const status =
          error.code === "DINING_CHASE_INPUT_INVALID"
            ? 400
            : error.code === "DINING_CHASE_PERMISSION_DENIED"
              ? 403
              : error.code === "DINING_CHASE_NOT_OFFERED" ||
                  error.code === "DINING_CHASE_NOT_BEING_MADE"
                ? 409
                : 503;
        response.status(status).json({ error: error.code.toLowerCase() });
      });
  });
  // WP-2423 item 8 ⑦ (decision 2): how many guests sit at the tables shown, and recording it.
  // WP-2423 item 8 ⑧ (Owner decision 3): move a table's party to another free table.
  router.post("/dining/table-move", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTableMove) {
      response.status(503).json({ error: "dining_table_move_unavailable" });
      return;
    }
    void options
      .diningTableMove({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (
          !(error instanceof MerchantDiningTableMoveError) ||
          error.code === "DINING_TABLE_MOVE_PERMISSION_DENIED"
        ) {
          failed(response, error);
          return;
        }
        const status =
          error.code === "DINING_TABLE_MOVE_INPUT_INVALID"
            ? 400
            : error.code === "DINING_TABLE_MOVE_UNAVAILABLE"
              ? 503
              : 409;
        response
          .status(status)
          .set("Cache-Control", NO_STORE)
          .json({ error: error.code.replace(/^DINING_/u, "").toLowerCase() });
      });
  });
  // WP-2423 item 8 ⑨ (DEC-DINING-TABLE-MERGE): merge this table's party into another seated table.
  router.post("/dining/table-merge", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTableMerge) {
      response.status(503).json({ error: "dining_table_merge_unavailable" });
      return;
    }
    void options
      .diningTableMerge({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (
          !(error instanceof MerchantDiningTableMergeError) ||
          error.code === "DINING_TABLE_MERGE_PERMISSION_DENIED"
        ) {
          failed(response, error);
          return;
        }
        const status =
          error.code === "DINING_TABLE_MERGE_INPUT_INVALID"
            ? 400
            : error.code === "DINING_TABLE_MERGE_UNAVAILABLE"
              ? 503
              : 409;
        response
          .status(status)
          .set("Cache-Control", NO_STORE)
          .json({ error: error.code.replace(/^DINING_/u, "").toLowerCase() });
      });
  });
  router.post("/dining/party-size", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningPartySize) {
      response.status(503).json({ error: "dining_party_size_unavailable" });
      return;
    }
    void options
      .diningPartySize({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (
          !(error instanceof MerchantDiningPartySizeError) ||
          error.code === "DINING_PARTY_SIZE_PERMISSION_DENIED"
        ) {
          failed(response, error);
          return;
        }
        const status =
          error.code === "DINING_PARTY_SIZE_INPUT_INVALID"
            ? 400
            : error.code === "DINING_PARTY_SIZE_UNAVAILABLE"
              ? 503
              : 409;
        response
          .status(status)
          .set("Cache-Control", NO_STORE)
          .json({ error: error.code.replace(/^DINING_/u, "").toLowerCase() });
      });
  });
  // WP-2423 item 8 ⑦ 4b-2: the table's per-head tea charge, and bringing it to the party size.
  router.post("/dining/tea-charge", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTeaCharge) {
      response.status(503).json({ error: "dining_tea_charge_unavailable" });
      return;
    }
    void options
      .diningTeaCharge({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (
          !(error instanceof MerchantDiningTeaChargeError) ||
          error.code === "DINING_TEA_CHARGE_PERMISSION_DENIED"
        ) {
          failed(response, error);
          return;
        }
        response
          .status(
            error.code === "DINING_TEA_CHARGE_INPUT_INVALID"
              ? 400
              : error.code === "DINING_TEA_CHARGE_CHANGED"
                ? 409
                : 503,
          )
          .set("Cache-Control", NO_STORE)
          .json({ error: error.code.toLowerCase() });
      });
  });
  router.post("/dining/round-hold-setting", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningRoundHoldSetting) {
      response.status(503).json({ error: "dining_round_hold_setting_unavailable" });
      return;
    }
    void options
      .diningRoundHoldSetting({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => heldRoundFailure(response, error));
  });
  // WP-2423 同桌结账: what guests paying on their phones start with (the whole table or their own).
  router.post(
    "/dining/checkout-scope-setting",
    sameOriginMutation(options),
    (request, response) => {
      const sessionCookie = cookie(request, "__Host-bop-merchant"),
        csrf = exactHeader(request, "x-bop-csrf");
      if (
        sessionCookie === null ||
        csrf === null ||
        csrf.length === 0 ||
        Object.keys(request.query).length !== 0
      ) {
        denied(response);
        return;
      }
      if (!options.diningCheckoutScopeSetting) {
        response.status(503).json({ error: "dining_checkout_scope_setting_unavailable" });
        return;
      }
      void options
        .diningCheckoutScopeSetting({ sessionCookie, csrf, command: request.body })
        .then((result) => response.set("Cache-Control", NO_STORE).json(result))
        .catch((error: unknown) => heldRoundFailure(response, error));
    },
  );
  // WP-2423 item 8 ⑤ DEC-DINING-QR-JOIN: phones at the table, pause/resume QR joining, remove.
  router.post("/dining/sessions/qr-join", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningQrJoin) {
      response.status(503).json({ error: "dining_qr_join_unavailable" });
      return;
    }
    void options
      .diningQrJoin({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => failed(response, error));
  });
  // WP-2423 shared-table-checkout (c): what guests put in the table's cart and haven't sent; staff
  // take a dish out with a reason (recorded and attributed).
  router.post("/dining/sessions/table-cart", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTableCart) {
      response.status(503).json({ error: "dining_table_cart_unavailable" });
      return;
    }
    void options
      .diningTableCart({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => tableCartFailure(response, error));
  });
  router.post("/dining/sessions/regenerate", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningJoinRegenerate) {
      response.status(503).json({ error: "dining_join_regenerate_unavailable" });
      return;
    }
    void options
      .diningJoinRegenerate({ sessionCookie, csrf, command: request.body })
      .then((r) => {
        if (
          !r ||
          !["Issued", "AlreadyApplied"].includes(r.status) ||
          !Number.isSafeInteger(r.generation) ||
          r.generation < 1 ||
          !Number.isSafeInteger(r.capabilityVersion) ||
          r.capabilityVersion < 1 ||
          !["HumanCode", "Invitation"].includes(r.joinKind) ||
          (r.status === "Issued" &&
            (typeof r.joinCredential !== "string" ||
              !(r.joinKind === "HumanCode" ? /^[0-9]{6}$/u : /^[A-Za-z0-9_-]{22}$/u).test(
                r.joinCredential,
              )))
        ) {
          failed(response, new Error("MERCHANT_BFF_RESULT_INVALID"));
          return;
        }
        response.json({
          status: r.status,
          generation: r.generation,
          capabilityVersion: r.capabilityVersion,
          joinKind: r.joinKind,
          ...(r.status === "Issued" ? { joinCredential: r.joinCredential } : {}),
        });
      })
      .catch((error: unknown) => failed(response, error));
  });

  router.post(
    "/dining/sessions/host-transfer",
    sameOriginMutation(options),
    (request, response) => {
      const sessionCookie = cookie(request, "__Host-bop-merchant"),
        csrf = exactHeader(request, "x-bop-csrf");
      if (
        sessionCookie === null ||
        csrf === null ||
        csrf.length === 0 ||
        Object.keys(request.query).length !== 0
      ) {
        denied(response);
        return;
      }
      if (!options.diningHostTransfer) {
        response.status(503).json({ error: "dining_host_transfer_unavailable" });
        return;
      }
      void options
        .diningHostTransfer({ sessionCookie, csrf, command: request.body })
        .then((result) => {
          const reference =
            /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
          if (
            !result ||
            !["Applied", "AlreadyApplied"].includes(result.status) ||
            !reference.test(result.operationReference) ||
            !reference.test(result.diningSessionReference) ||
            !reference.test(String(result.hostParticipantReference)) ||
            (result.previousHostParticipantReference !== null &&
              !reference.test(result.previousHostParticipantReference)) ||
            result.hostParticipantReference === result.previousHostParticipantReference ||
            !Number.isSafeInteger(result.sessionVersion) ||
            result.sessionVersion < 2 ||
            result.sessionVersion > 2147483647 ||
            !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(result.transferredAt) ||
            !Number.isFinite(Date.parse(result.transferredAt)) ||
            new Date(result.transferredAt).toISOString() !== result.transferredAt
          ) {
            failed(response, new Error("MERCHANT_BFF_RESULT_INVALID"));
            return;
          }
          response.json({
            status: result.status,
            operationReference: result.operationReference,
            diningSessionReference: result.diningSessionReference,
            previousHostParticipantReference: result.previousHostParticipantReference,
            hostParticipantReference: result.hostParticipantReference,
            sessionVersion: result.sessionVersion,
            transferredAt: result.transferredAt,
          });
        })
        .catch((error: unknown) => failed(response, error));
    },
  );

  router.post(
    "/dining/sessions/host-selection",
    sameOriginMutation(options),
    (request, response) => {
      const sessionCookie = cookie(request, "__Host-bop-merchant"),
        csrf = exactHeader(request, "x-bop-csrf");
      if (
        sessionCookie === null ||
        csrf === null ||
        csrf.length === 0 ||
        Object.keys(request.query).length !== 0
      ) {
        denied(response);
        return;
      }
      if (!options.diningHostSelection) {
        response.status(503).json({ error: "dining_host_selection_unavailable" });
        return;
      }
      void options
        .diningHostSelection({ sessionCookie, csrf, query: request.body })
        .then((result) => {
          const reference =
            /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
          const instant = (value: string) =>
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(value) &&
            Number.isFinite(Date.parse(value)) &&
            new Date(value).toISOString() === value;
          if (
            !result ||
            !reference.test(result.diningSessionReference) ||
            !Number.isSafeInteger(result.sessionVersion) ||
            result.sessionVersion < 1 ||
            result.sessionVersion >= 2147483647 ||
            !["Active", "Closing"].includes(result.phase) ||
            (result.hostParticipantReference !== null &&
              !reference.test(result.hostParticipantReference)) ||
            !instant(result.observedAt) ||
            !Array.isArray(result.participants) ||
            result.participants.length > 100
          ) {
            failed(response, new Error("MERCHANT_BFF_RESULT_INVALID"));
            return;
          }
          const seen = new Set<string>();
          for (const p of result.participants) {
            if (
              !p ||
              !reference.test(p.participantReference) ||
              !instant(p.joinedAt) ||
              p.joinedAt > result.observedAt ||
              p.isHost !== (p.participantReference === result.hostParticipantReference) ||
              seen.has(p.participantReference)
            ) {
              failed(response, new Error("MERCHANT_BFF_RESULT_INVALID"));
              return;
            }
            seen.add(p.participantReference);
          }
          response.json({
            diningSessionReference: result.diningSessionReference,
            sessionVersion: result.sessionVersion,
            phase: result.phase,
            hostParticipantReference: result.hostParticipantReference,
            observedAt: result.observedAt,
            participants: result.participants.map((p) => ({
              participantReference: p.participantReference,
              joinedAt: p.joinedAt,
              isHost: p.isHost,
            })),
          });
        })
        .catch((error: unknown) => failed(response, error));
    },
  );

  router.post("/dining/sessions/start", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningSessionStart) {
      response.status(503).json({ error: "dining_session_start_unavailable" });
      return;
    }
    void options
      .diningSessionStart({ sessionCookie, csrf, command: request.body })
      .then((result) => {
        const reference = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
        if (
          !result ||
          !["Issued", "AlreadyApplied"].includes(result.status) ||
          !reference.test(result.diningSessionReference) ||
          !reference.test(result.tableReference) ||
          !Number.isSafeInteger(result.sessionVersion) ||
          result.sessionVersion < 1 ||
          !Number.isSafeInteger(result.tableAssignmentVersion) ||
          result.tableAssignmentVersion < 1 ||
          !["Invitation", "HumanCode"].includes(result.joinKind) ||
          (result.status === "Issued" &&
            (typeof result.joinCredential !== "string" ||
              !(result.joinKind === "HumanCode" ? /^[0-9]{6}$/u : /^[A-Za-z0-9_-]{22}$/u).test(
                result.joinCredential,
              )))
        ) {
          failed(response, new Error("MERCHANT_BFF_RESULT_INVALID"));
          return;
        }
        response.json({
          status: result.status,
          diningSessionReference: result.diningSessionReference,
          sessionVersion: result.sessionVersion,
          tableReference: result.tableReference,
          tableAssignmentVersion: result.tableAssignmentVersion,
          joinKind: result.joinKind,
          ...(result.status === "Issued" ? { joinCredential: result.joinCredential } : {}),
        });
      })
      .catch((error: unknown) => {
        // WP-2423 item 13 ②: staff are told why, and that seated tables carry on.
        if (error instanceof DiningSessionStartPausedError) {
          response.status(409).set("Cache-Control", NO_STORE).json({ error: "new_guests_paused" });
          return;
        }
        failed(response, error);
      });
  });

  router.post("/dining/tables", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTables) {
      response.status(503).json({ error: "dining_tables_unavailable" });
      return;
    }
    void options
      .diningTables({ sessionCookie, csrf, query: request.body })
      .then((result) => response.json(result))
      .catch((error: unknown) => failed(response, error));
  });

  // WP-2423 Q28 DEC-DINING-STAFF-CALL: how many guests wait for staff, and answering one call.
  router.post("/dining/staff-calls/count", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningStaffCallCount) {
      response.status(503).json({ error: "dining_staff_calls_unavailable" });
      return;
    }
    void options
      .diningStaffCallCount({ sessionCookie, csrf })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => failed(response, error));
  });
  router.post("/dining/staff-calls/answer", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningStaffCallAnswer) {
      response.status(503).json({ error: "dining_staff_calls_unavailable" });
      return;
    }
    void options
      .diningStaffCallAnswer({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => failed(response, error));
  });

  // WP-2423 (M171): staff mark the allergens a table must avoid (ticks, no free text).
  router.post("/dining/table-allergies", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTableAllergies) {
      response.status(503).json({ error: "dining_table_allergies_unavailable" });
      return;
    }
    void options
      .diningTableAllergies({ sessionCookie, csrf, command: request.body })
      .then((result) =>
        response
          .status(result.status === "Invalid" ? 422 : result.status === "Conflict" ? 409 : 200)
          .set("Cache-Control", NO_STORE)
          .json(result),
      )
      .catch((error: unknown) => failed(response, error));
  });

  // WP-2423 DEC-DINE-IN-PAY-LATER: the Store's dine-in payment timing (Owner, Store Manager).
  router.post("/dining/payment-timing", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningPaymentTimingRead) {
      response.status(503).json({ error: "dining_payment_timing_unavailable" });
      return;
    }
    void options
      .diningPaymentTimingRead({ sessionCookie, csrf })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => failed(response, error));
  });
  router.post("/dining/payment-timing/change", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningPaymentTimingChange) {
      response.status(503).json({ error: "dining_payment_timing_unavailable" });
      return;
    }
    void options
      .diningPaymentTimingChange({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => failed(response, error));
  });

  // WP-2423 DEC-DINING-GUEST-TABLE-START: whoever may pause ordering stops guests starting tables.
  router.post("/dining/guest-table-start/off", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.guestTableStartOff) {
      response.status(503).json({ error: "guest_table_start_unavailable" });
      return;
    }
    void options
      .guestTableStartOff({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        if (!(error instanceof GuestTableStartOffError)) {
          failed(response, error);
          return;
        }
        if (error.code === "Denied") {
          denied(response);
          return;
        }
        noteFailure(response, error);
        if (error.code === "Changed")
          response.status(409).json({ error: "guest_table_start_changed" });
        else response.status(503).json({ error: "guest_table_start_unavailable" });
      });
  });

  // WP-2423 DEC-DINE-IN-PAY-LATER: a pay-later table's bill, and its one payment (card machine or
  // cash) recorded at checkout. Refusals keep their meaning for the page (409 changed/owed, 422 cash
  // short); a missing permission reads as denied.
  const checkoutFailure = (response: Response, error: unknown) => {
    noteFailure(response, error);
    const code = error instanceof DiningTableCheckoutError ? error.code : null;
    if (code === null || code === "TABLE_CHECKOUT_PERMISSION_DENIED") {
      failed(response, error);
      return;
    }
    const status =
      code === "TABLE_CHECKOUT_INPUT_INVALID"
        ? 400
        : code === "TABLE_CHECKOUT_TENDER_SHORT" || code === "TABLE_CHECKOUT_SLIP_AMOUNT_INVALID"
          ? 422
          : code === "TABLE_CHECKOUT_UNAVAILABLE"
            ? 503
            : 409;
    const totalMinor = error instanceof DiningTableCheckoutError ? error.totalMinor : null;
    response
      .status(status)
      .set("Cache-Control", NO_STORE)
      .json({
        error: code.replace(/^TABLE_CHECKOUT_/u, "").toLowerCase(),
        // Batch 72: a paper slip refusal names what the bill takes, to show beside the slip's.
        ...(totalMinor === null ? {} : { totalMinor }),
      });
  };
  router.post("/dining/table-bill", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTableBill) {
      response.status(503).json({ error: "dining_table_bill_unavailable" });
      return;
    }
    void options
      .diningTableBill({ sessionCookie, csrf, query: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => checkoutFailure(response, error));
  });
  router.post("/dining/table-settle", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTableSettle) {
      response.status(503).json({ error: "dining_table_settle_unavailable" });
      return;
    }
    void options
      .diningTableSettle({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => checkoutFailure(response, error));
  });

  // WP-2423 item 8 ④ DEC-DINE-IN-SPLIT-BILL: split the table's bill (or pay it whole again).
  router.post("/dining/table-split", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTableSplit) {
      response.status(503).json({ error: "dining_table_split_unavailable" });
      return;
    }
    void options
      .diningTableSplit({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => checkoutFailure(response, error));
  });

  // S4: stop a phone payment a guest gave up on, so the table can be paid another way.
  router.post(
    "/dining/table-online-payment/stop",
    sameOriginMutation(options),
    (request, response) => {
      const sessionCookie = cookie(request, "__Host-bop-merchant"),
        csrf = exactHeader(request, "x-bop-csrf");
      if (
        sessionCookie === null ||
        csrf === null ||
        csrf.length === 0 ||
        Object.keys(request.query).length !== 0
      ) {
        denied(response);
        return;
      }
      if (!options.diningTableOnlinePaymentStop) {
        response.status(503).json({ error: "dining_table_online_payment_unavailable" });
        return;
      }
      void options
        .diningTableOnlinePaymentStop({ sessionCookie, csrf, command: request.body })
        .then((result) => response.set("Cache-Control", NO_STORE).json(result))
        .catch((error: unknown) => checkoutFailure(response, error));
    },
  );

  router.post("/dining/tables/availability", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTableCommand) {
      response.status(503).json({ error: "dining_table_command_unavailable" });
      return;
    }
    void options
      .diningTableCommand({ sessionCookie, csrf, command: request.body })
      .then((result) => {
        const reference = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
        if (
          !result ||
          !["Applied", "AlreadyApplied"].includes(result.status) ||
          !reference.test(result.tableReference) ||
          !["Available", "TemporarilyBlocked"].includes(result.operationalState) ||
          !Number.isSafeInteger(result.aggregateVersion) ||
          result.aggregateVersion < 1
        ) {
          failed(response, new Error("MERCHANT_BFF_RESULT_INVALID"));
          return;
        }
        response.json({
          status: result.status,
          tableReference: result.tableReference,
          operationalState: result.operationalState,
          aggregateVersion: result.aggregateVersion,
        });
      })
      .catch((error: unknown) => failed(response, error));
  });

  // WP-2423 Q11: table QR codes. Unknown failures stay denied; a changed table answers 409 so the
  // page refreshes instead of telling staff they lack permission.
  const tableQrRoute = (
    path: string,
    run: (
      port: NonNullable<MerchantBffRouterOptions["diningTableQr"]>,
      input: { sessionCookie: string; csrf: string; body: unknown },
    ) => Promise<unknown>,
  ) =>
    router.post(path, sameOriginMutation(options), (request, response) => {
      const sessionCookie = cookie(request, "__Host-bop-merchant"),
        csrf = exactHeader(request, "x-bop-csrf");
      response.setHeader("Cache-Control", "no-store");
      if (
        sessionCookie === null ||
        csrf === null ||
        csrf.length === 0 ||
        Object.keys(request.query).length !== 0
      ) {
        denied(response);
        return;
      }
      if (!options.diningTableQr) {
        response.status(503).json({ error: "dining_table_qr_unavailable" });
        return;
      }
      void run(options.diningTableQr, { sessionCookie, csrf, body: request.body })
        .then((result) => response.json(result))
        .catch((error: unknown) => {
          if (error instanceof Error && error.message === "TABLE_QR_CONFLICT")
            response.status(409).json({ error: "dining_table_qr_changed" });
          // 2026-11-01: adding, renaming or retiring a table, refused for a reason staff can act on.
          else if (error instanceof Error && error.message === "TABLE_NAME_TAKEN")
            response.status(409).json({ error: "dining_table_name_taken" });
          else if (error instanceof Error && error.message === "TABLE_SEATED")
            response.status(409).json({ error: "dining_table_seated" });
          else if (error instanceof Error && error.message === "TABLE_QR_INVALID")
            response.status(400).json({ error: "dining_table_invalid" });
          // Batch 58: more tables than one printed sheet holds, refused (not an outage).
          else if (error instanceof Error && error.message === "TABLE_QR_TOO_MANY")
            response.status(413).json({ error: "dining_table_qr_too_many" });
          else failed(response, error);
        });
    });
  tableQrRoute("/dining/table-qr", (port, input) =>
    port.list({ sessionCookie: input.sessionCookie, csrf: input.csrf, query: input.body }),
  );
  tableQrRoute("/dining/table-qr/command", (port, input) =>
    port.command({ sessionCookie: input.sessionCookie, csrf: input.csrf, command: input.body }),
  );
  tableQrRoute("/dining/table-qr/tables", (port, input) =>
    port.manage({ sessionCookie: input.sessionCookie, csrf: input.csrf, command: input.body }),
  );
  tableQrRoute("/dining/table-qr/pickup-poster", (port, input) =>
    port.pickupPoster({ sessionCookie: input.sessionCookie, csrf: input.csrf, query: input.body }),
  );
  tableQrRoute("/dining/table-qr/sheet", (port, input) =>
    port.sheet({ sessionCookie: input.sessionCookie, csrf: input.csrf, query: input.body }),
  );

  router.post("/dining/order-progress", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningOrderProgress) {
      response.status(503).json({ error: "dining_order_progress_unavailable" });
      return;
    }
    void options
      .diningOrderProgress({ sessionCookie, csrf, query: request.body })
      .then((current) => {
        if (!current) {
          response.status(404).json({ error: "dining_order_progress_unavailable" });
          return;
        }
        response.json(orderProgressResponse(current));
      })
      .catch((error: unknown) => failed(response, error));
  });

  // DEC-TABLE-CLOSE-GUESTS-LEFT: what closing a table whose guests left resolves and refunds.
  router.post("/dining/table-close-plan", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningTableClosePlan) {
      response.status(503).json({ error: "dining_table_close_plan_unavailable" });
      return;
    }
    // A body that is not the two references is the request's own fault (400), never a 503 "try
    // again" logged as a fault; the service checks the references themselves.
    const body: unknown = request.body;
    if (
      body === null ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).length !== 2 ||
      typeof (body as Record<string, unknown>).orderReference !== "string" ||
      typeof (body as Record<string, unknown>).diningSessionReference !== "string"
    ) {
      response
        .status(400)
        .set("Cache-Control", NO_STORE)
        .json({ error: "dining_table_close_plan_invalid" });
      return;
    }
    const closePlan = options.diningTableClosePlan;
    // Batch 42 (v15 40P01): a read that lost a lock race with another table read or command is
    // run once more as a whole (nothing of it committed); one that loses again is "try again".
    void retryTransactionConflict(() => closePlan({ sessionCookie, csrf, query: body }), {
      attempts: 2,
    })
      .then((plan) => {
        if (!plan) {
          response.status(404).json({ error: "dining_table_close_plan_not_found" });
          return;
        }
        response.json(tableClosePlanResponse(plan));
      })
      .catch((error: unknown) => {
        noteFailure(response, error);
        // Batch 43 (v15 TM2): a staff session signed out or pushed out, or a stale CSRF token
        // (BROWSER_SESSION_DENIED / _INPUT_INVALID), is refused as on every merchant route: 403,
        // so the page sends them to sign in, never "try again" logged as a fault.
        if (isMerchantRefusal(error)) denied(response);
        else response.status(503).json({ error: "dining_table_close_plan_unavailable" });
      });
  });

  router.post("/dining/serve", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningServe) {
      response.status(503).json({ error: "dining_serve_unavailable" });
      return;
    }
    void options
      .diningServe({ sessionCookie, csrf, command: request.body })
      .then((result) =>
        response.json({
          status: result.status,
          itemServiceVersion: result.itemServiceVersion,
        }),
      )
      .catch((error: unknown) => {
        // M147: served on another screen, or changed since read — 409, never "no permission".
        if (merchantFailureCode(error) === diningServeChangedCode) {
          response.status(409).set("Cache-Control", NO_STORE).json({ error: "changed" });
          return;
        }
        // v15 b19: a body that is not a serve command is the request's fault, never "no permission".
        if (merchantFailureCode(error) === diningServeInvalidCode) {
          response.status(400).set("Cache-Control", NO_STORE).json({ error: "input_invalid" });
          return;
        }
        failed(response, error);
      });
  });

  // WP-2423: "Serve all ready items" for a round or a table. 200 reports every line (served,
  // already served elsewhere, changed, failed); 503 means the outcome is unknown and the same
  // request (same operation reference) may be retried safely.
  router.post("/dining/serve-ready", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningServeReady) {
      response.status(503).json({ error: "dining_serve_ready_unavailable" });
      return;
    }
    void options
      .diningServeReady({ sessionCookie, csrf, command: request.body })
      .then((result) =>
        response.json({
          operationReference: result.operationReference,
          served: result.served,
          alreadyServed: result.alreadyServed,
          changed: result.changed,
          failed: result.failed,
          lines: result.lines.map((line) => ({
            orderItemReference: line.orderItemReference,
            outcome: line.outcome,
          })),
        }),
      )
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (error instanceof DiningServeReadyError && error.code === "Invalid")
          response.status(400).json({ error: "dining_serve_ready_invalid" });
        else if (error instanceof DiningServeReadyError && error.code === "NotFound")
          response.status(404).json({ error: "dining_serve_ready_not_found" });
        else if (
          (error instanceof DiningServeReadyError && error.code === "PermissionDenied") ||
          // Batch 43: an ended sign-in or stale CSRF token is a refusal, never "unavailable".
          isMerchantRefusal(error)
        )
          denied(response);
        else response.status(503).json({ error: "dining_serve_ready_unavailable" });
      });
  });

  router.post("/dining/item-service", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningItemService) {
      response.status(503).json({ error: "dining_item_service_unavailable" });
      return;
    }
    void options
      .diningItemService({ sessionCookie, csrf, command: request.body })
      .then((result) =>
        response.json({
          status: result.status,
          itemServiceVersion: result.record.itemServiceVersion,
        }),
      )
      .catch((error: unknown) => failed(response, error));
  });

  router.post("/dining/closing", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.diningClosing) {
      response.status(503).json({ error: "dining_closing_unavailable" });
      return;
    }
    void options
      .diningClosing({ sessionCookie, csrf, command: request.body })
      .then((result) => {
        if (
          !result ||
          !["Applied", "AlreadyApplied"].includes(result.status) ||
          !["Active", "Closing", "Closed"].includes(result.phase) ||
          !Number.isSafeInteger(result.sessionVersion) ||
          result.sessionVersion < 1
        ) {
          failed(response, new Error("MERCHANT_BFF_RESULT_INVALID"));
          return;
        }
        response.json({
          status: result.status,
          phase: result.phase,
          sessionVersion: result.sessionVersion,
        });
      })
      .catch((error: unknown) => {
        noteFailure(response, error);
        // WP-2423 (B759): a table that cannot close yet is a 409, never a permission message.
        const code =
          error instanceof DiningClosingError || error instanceof DiningCheckoutAlreadyPaidError
            ? error.code
            : null;
        // Batch 43: an ended sign-in or stale CSRF token is refused as on every merchant route.
        if (code === null && isMerchantRefusal(error)) {
          denied(response);
          return;
        }
        const [status, body] =
          code === "DINING_CHECKOUT_ALREADY_PAID"
            ? ([409, "table_already_paid"] as const)
            : code === "DINING_CHECKOUT_GUEST_PAYING"
              ? ([409, "table_guest_paying"] as const)
              : code === "DINING_CLOSING_PERMISSION_DENIED"
                ? ([403, "dining_closing_permission_denied"] as const)
                : // Batch 45: a table visit this Store has no record of (a stale panel after a
                  // store switch) is not found, never "unavailable"; the page reads the tables again.
                  code === "DINING_CLOSING_SESSION_NOT_FOUND"
                  ? ([404, "dining_session_not_found"] as const)
                  : code === "DINING_CLOSING_VERSION_CONFLICT" ||
                      code === "DINING_CLOSING_PHASE_CONFLICT" ||
                      code === "DINING_CLOSING_IDEMPOTENCY_CONFLICT"
                    ? ([409, "dining_session_changed"] as const)
                    : code === "DINING_CLOSING_TASK_REQUIRED" ||
                        code === "DINING_CLOSING_BATCH_NOT_TERMINAL"
                      ? ([409, "dining_session_not_ready"] as const)
                      : ([503, "dining_closing_unavailable"] as const);
        response.status(status).set("Cache-Control", NO_STORE).json({ error: body });
      });
  });
}
