-- bop-rms-migration: 1
-- owner: @rms/ordering
-- schema: rms_ordering
-- phase: expand
-- risk: medium
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 60000
-- recovery: forward-fix
-- WP-2423 batch 70 (runbook gap G15, DEC-COMP-REVERSAL): a manager's comp or discount made by
-- mistake, or on a dish the guests then refuse, is undone by its own append-only record: who,
-- when, why, which comp and exactly the money it gives back to the bill. The comp itself is never
-- updated or deleted; both stay on the record, and every reader takes a reversed comp out of the
-- bill, the reports and the day-end comps line (net). A guest's points (POINTS_REDEMPTION) are
-- never reversed here (Loyalty owns them).
-- One reversal per comp. Only on an Order still open, on a round and a dish not cancelled; the
-- command checks under the Order's fence that the table has not paid (Payment is not read here).
-- A dish taken off the bill with its comp records the reversal first (reason DISH_REMOVED) and its
-- cancellation after it, in one transaction.
-- Because a reversed comp no longer covers its dishes, the comp checks (2000_998) count only comps
-- still standing: a reversed whole-line reduction leaves the line free for another decision, and a
-- comp of some of a line's dishes takes round(amount × (p+k) / q) less what the standing comps
-- already take (identical to 2000_998 while nothing is reversed: they take round(amount × p / q)).
-- The partial unique index "one whole-line reduction per dish line" is replaced by the same check
-- in the line trigger, counting standing reductions only, under the Order's disposition lock.
-- Grants: api SELECT/INSERT (Owner standing approval 2026-10-14, WP-2423).
CREATE TABLE rms_ordering.order_item_price_reduction_reversal (
 reversal_id platform_helpers.uuid_v7 PRIMARY KEY,
 operation_id platform_helpers.uuid_v7 NOT NULL,
 brand_id platform_helpers.uuid_v7 NOT NULL,
 store_id platform_helpers.uuid_v7 NOT NULL,
 order_id platform_helpers.uuid_v7 NOT NULL,
 order_batch_id platform_helpers.uuid_v7 NOT NULL,
 order_item_id platform_helpers.uuid_v7 NOT NULL,
 reduction_id platform_helpers.uuid_v7 NOT NULL
  REFERENCES rms_ordering.order_item_price_reduction(reduction_id),
 net_minor bigint NOT NULL CHECK (net_minor >= 0),
 tax_minor bigint NOT NULL CHECK (tax_minor >= 0),
 fee_minor bigint NOT NULL CHECK (fee_minor >= 0),
 total_minor bigint NOT NULL CHECK (total_minor > 0),
 tax_rounding_minor bigint NOT NULL CHECK (tax_rounding_minor BETWEEN -9 AND 9),
 currency_code text NOT NULL CHECK (currency_code = 'CAD'),
 reason_code text NOT NULL CHECK (reason_code IN ('ENTERED_IN_ERROR','WRONG_DISH_CHOSEN','DISH_REMOVED')),
 actor_id platform_helpers.uuid_v7 NOT NULL,
 permission_code text NOT NULL CHECK (permission_code = 'ordering.order.comp'),
 audit_id platform_helpers.uuid_v7 NOT NULL UNIQUE,
 reversed_at timestamptz NOT NULL CHECK (isfinite(reversed_at) AND reversed_at=date_trunc('milliseconds',reversed_at)),
 CONSTRAINT order_item_price_reduction_reversal_total CHECK (
  total_minor::numeric = net_minor::numeric + tax_minor::numeric + fee_minor::numeric
 ),
 -- A comp is reversed once.
 CONSTRAINT order_item_price_reduction_reversal_once UNIQUE (brand_id,store_id,reduction_id),
 CONSTRAINT order_item_price_reduction_reversal_operation UNIQUE (brand_id,store_id,operation_id,reduction_id),
 FOREIGN KEY (order_batch_id,order_id,brand_id,store_id)
  REFERENCES rms_ordering.order_batch(order_batch_id,order_id,brand_id,store_id)
);
CREATE INDEX order_item_price_reduction_reversal_order_idx
 ON rms_ordering.order_item_price_reduction_reversal (brand_id,store_id,order_id);
CREATE INDEX order_item_price_reduction_reversal_reversed_idx
 ON rms_ordering.order_item_price_reduction_reversal (brand_id,store_id,reversed_at);

CREATE FUNCTION rms_ordering.validate_order_item_price_reduction_reversal() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
 comp rms_ordering.order_item_price_reduction%ROWTYPE;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('OrderingOrderDisposition:'||NEW.brand_id||':'||NEW.store_id||':'||NEW.order_id,0));
 SELECT * INTO comp FROM rms_ordering.order_item_price_reduction WHERE reduction_id=NEW.reduction_id;
 IF NOT FOUND OR comp.brand_id<>NEW.brand_id OR comp.store_id<>NEW.store_id OR comp.order_id<>NEW.order_id
  OR comp.order_batch_id<>NEW.order_batch_id OR comp.order_item_id<>NEW.order_item_id
 THEN RAISE EXCEPTION 'price reduction reversal comp not found' USING ERRCODE='23514'; END IF;
 IF comp.reason_code = 'POINTS_REDEMPTION'
 THEN RAISE EXCEPTION 'price reduction reversal of points' USING ERRCODE='23514'; END IF;
 -- Exactly the money the comp took off comes back to the bill.
 IF NEW.net_minor<>comp.net_minor OR NEW.tax_minor<>comp.tax_minor OR NEW.fee_minor<>comp.fee_minor
  OR NEW.total_minor<>comp.total_minor OR NEW.tax_rounding_minor<>comp.tax_rounding_minor
  OR NEW.currency_code<>comp.currency_code OR NEW.reversed_at<comp.decided_at
 THEN RAISE EXCEPTION 'price reduction reversal amount mismatch' USING ERRCODE='23514'; END IF;
 IF EXISTS (SELECT 1 FROM rms_ordering.order_termination_record WHERE brand_id=NEW.brand_id
   AND store_id=NEW.store_id AND order_id=NEW.order_id)
  OR (SELECT status FROM rms_ordering.order_closure_version WHERE brand_id=NEW.brand_id AND store_id=NEW.store_id
   AND order_id=NEW.order_id ORDER BY closure_version DESC LIMIT 1)='Closed'
  OR EXISTS (SELECT 1 FROM rms_ordering.order_staff_cancellation WHERE brand_id=NEW.brand_id
   AND store_id=NEW.store_id AND order_id=NEW.order_id AND order_batch_id=NEW.order_batch_id)
  OR EXISTS (SELECT 1 FROM rms_ordering.order_batch_checkout_cancellation WHERE brand_id=NEW.brand_id
   AND store_id=NEW.store_id AND order_id=NEW.order_id AND order_batch_id=NEW.order_batch_id)
  OR EXISTS (SELECT 1 FROM rms_ordering.order_item_staff_cancellation c WHERE c.brand_id=NEW.brand_id
   AND c.store_id=NEW.store_id AND c.order_id=NEW.order_id AND NEW.order_item_id::uuid = ANY(c.order_item_ids))
 THEN RAISE EXCEPTION 'price reduction reversal state conflict' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION rms_ordering.validate_order_item_price_reduction_reversal() FROM PUBLIC;
CREATE TRIGGER order_item_price_reduction_reversal_validate BEFORE INSERT ON rms_ordering.order_item_price_reduction_reversal
 FOR EACH ROW EXECUTE FUNCTION rms_ordering.validate_order_item_price_reduction_reversal();

CREATE FUNCTION rms_ordering.reject_order_item_price_reduction_reversal_mutation() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN RAISE EXCEPTION 'append-only price reduction reversal' USING ERRCODE='55000'; END;
$$;
REVOKE ALL ON FUNCTION rms_ordering.reject_order_item_price_reduction_reversal_mutation() FROM PUBLIC;
CREATE TRIGGER order_item_price_reduction_reversal_no_mutation BEFORE UPDATE OR DELETE ON rms_ordering.order_item_price_reduction_reversal
 FOR EACH ROW EXECUTE FUNCTION rms_ordering.reject_order_item_price_reduction_reversal_mutation();
CREATE TRIGGER order_item_price_reduction_reversal_no_truncate BEFORE TRUNCATE ON rms_ordering.order_item_price_reduction_reversal
 FOR EACH STATEMENT EXECUTE FUNCTION rms_ordering.reject_order_item_price_reduction_reversal_mutation();
ALTER TABLE rms_ordering.order_item_price_reduction_reversal ENABLE ROW LEVEL SECURITY;
ALTER TABLE rms_ordering.order_item_price_reduction_reversal FORCE ROW LEVEL SECURITY;
CREATE POLICY order_item_price_reduction_reversal_scope ON rms_ordering.order_item_price_reduction_reversal
 USING (brand_id=platform_helpers.current_brand_id() AND store_id=platform_helpers.current_store_id())
 WITH CHECK (brand_id=platform_helpers.current_brand_id() AND store_id=platform_helpers.current_store_id());
REVOKE ALL ON TABLE rms_ordering.order_item_price_reduction_reversal FROM PUBLIC;

-- The comp checks count only comps still standing (see the header).
DROP INDEX rms_ordering.order_item_price_reduction_whole_item;

CREATE OR REPLACE FUNCTION rms_ordering.validate_order_item_price_reduction() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
 item_snapshot jsonb;
 line_quantity integer;
 item_net bigint;
 item_tax bigint;
 item_fee bigint;
 want_net bigint;
 want_tax bigint;
 want_fee bigint;
 prior_quantity bigint;
 prior_net bigint;
 prior_tax bigint;
 prior_fee bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('OrderingOrderDisposition:'||NEW.brand_id||':'||NEW.store_id||':'||NEW.order_id,0));
 IF NOT EXISTS (SELECT 1 FROM rms_ordering.order_header WHERE brand_id=NEW.brand_id AND store_id=NEW.store_id
   AND order_id=NEW.order_id AND order_type='DineIn')
 THEN RAISE EXCEPTION 'price reduction order is not dine-in' USING ERRCODE='23514'; END IF;
 -- A round of a table that pays at the end (sent to the kitchen unpaid).
 IF NOT EXISTS (SELECT 1 FROM rms_ordering.order_pay_later_confirmation p
   JOIN rms_ordering.order_batch b ON b.brand_id=p.brand_id AND b.store_id=p.store_id AND b.order_id=p.order_id
    AND b.order_batch_id=p.order_batch_id AND b.submission_id=p.submission_id
   WHERE p.brand_id=NEW.brand_id AND p.store_id=NEW.store_id AND p.order_id=NEW.order_id
    AND p.order_batch_id=NEW.order_batch_id AND p.confirmed_at<=NEW.decided_at)
 THEN RAISE EXCEPTION 'price reduction round is not pay-later' USING ERRCODE='23514'; END IF;
 IF EXISTS (SELECT 1 FROM rms_ordering.order_termination_record WHERE brand_id=NEW.brand_id
   AND store_id=NEW.store_id AND order_id=NEW.order_id)
  OR (SELECT status FROM rms_ordering.order_closure_version WHERE brand_id=NEW.brand_id AND store_id=NEW.store_id
   AND order_id=NEW.order_id ORDER BY closure_version DESC LIMIT 1)='Closed'
  OR EXISTS (SELECT 1 FROM rms_ordering.order_staff_cancellation WHERE brand_id=NEW.brand_id
   AND store_id=NEW.store_id AND order_id=NEW.order_id AND order_batch_id=NEW.order_batch_id)
  OR EXISTS (SELECT 1 FROM rms_ordering.order_batch_checkout_cancellation WHERE brand_id=NEW.brand_id
   AND store_id=NEW.store_id AND order_id=NEW.order_id AND order_batch_id=NEW.order_batch_id)
  OR EXISTS (SELECT 1 FROM rms_ordering.order_item_staff_cancellation c WHERE c.brand_id=NEW.brand_id
   AND c.store_id=NEW.store_id AND c.order_id=NEW.order_id AND NEW.order_item_id::uuid = ANY(c.order_item_ids))
 THEN RAISE EXCEPTION 'price reduction state conflict' USING ERRCODE='23514'; END IF;
 SELECT quantity, transaction_snapshot_json->'pricing' INTO line_quantity, item_snapshot FROM rms_ordering.order_item
  WHERE brand_id=NEW.brand_id AND store_id=NEW.store_id AND order_id=NEW.order_id
   AND order_batch_id=NEW.order_batch_id AND order_item_id=NEW.order_item_id;
 IF item_snapshot IS NULL OR item_snapshot->'total'->>'currencyCode' IS DISTINCT FROM NEW.currency_code
 THEN RAISE EXCEPTION 'price reduction item not found' USING ERRCODE='23514'; END IF;
 IF NEW.comped_quantity IS NOT NULL AND (NEW.kind <> 'Comp' OR NEW.reason_code = 'POINTS_REDEMPTION')
 THEN RAISE EXCEPTION 'price reduction names dishes only for a comp' USING ERRCODE='23514'; END IF;
 -- Batch 70: the dishes and money the line's standing comps already cover (reversed ones left out).
 SELECT COALESCE(sum(comped_quantity),0), COALESCE(sum(net_minor),0),
  COALESCE(sum(tax_minor - tax_rounding_minor),0), COALESCE(sum(fee_minor),0)
  INTO prior_quantity, prior_net, prior_tax, prior_fee
  FROM rms_ordering.order_item_price_reduction r WHERE brand_id=NEW.brand_id AND store_id=NEW.store_id
   AND order_item_id=NEW.order_item_id AND comped_quantity IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM rms_ordering.order_item_price_reduction_reversal v
    WHERE v.brand_id=r.brand_id AND v.store_id=r.store_id AND v.reduction_id=r.reduction_id);
 item_net := (item_snapshot->'subtotal'->>'amountMinor')::bigint - (item_snapshot->'discount'->>'amountMinor')::bigint;
 item_tax := (item_snapshot->'tax'->>'amountMinor')::bigint;
 item_fee := (item_snapshot->'fee'->>'amountMinor')::bigint;
 IF item_net <= 0 THEN RAISE EXCEPTION 'price reduction item has no price' USING ERRCODE='23514'; END IF;
 IF NEW.comped_quantity IS NOT NULL THEN
  -- Dishes p+1..p+k of q: round(x(p+k)/q) less what the standing comps take, half up, for net,
  -- tax and fee.
  want_net := (item_net*(prior_quantity+NEW.comped_quantity)*2 + line_quantity) / (2*line_quantity) - prior_net;
  want_tax := (item_tax*(prior_quantity+NEW.comped_quantity)*2 + line_quantity) / (2*line_quantity) - prior_tax;
  want_fee := (item_fee*(prior_quantity+NEW.comped_quantity)*2 + line_quantity) / (2*line_quantity) - prior_fee;
 ELSE
  want_net := CASE NEW.kind
   WHEN 'Comp' THEN item_net
   WHEN 'Percent' THEN (item_net*NEW.percent + 50) / 100
   ELSE NEW.net_minor END;
  want_tax := CASE WHEN want_net = item_net THEN item_tax
   ELSE (item_tax*want_net*2 + item_net) / (2*item_net) END;
  want_fee := CASE WHEN want_net = item_net THEN item_fee
   ELSE (item_fee*want_net*2 + item_net) / (2*item_net) END;
 END IF;
 IF want_net < 1 OR want_net > item_net OR NEW.net_minor <> want_net
  OR (NEW.kind = 'Amount' AND NEW.net_minor >= item_net)
  OR (NEW.tax_rounding_minor <> 0 AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(item_snapshot->'taxComponents') c
   WHERE c->>'treatment'='Taxable' AND (c->>'rate')::numeric > 0))
  OR NEW.tax_minor - NEW.tax_rounding_minor <> want_tax
  OR NEW.fee_minor <> want_fee
 THEN RAISE EXCEPTION 'price reduction amount mismatch' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION rms_ordering.validate_order_item_price_reduction() FROM PUBLIC;

-- After the row's own checks: a standing whole-line reduction stands alone on its line, and the
-- standing comps naming their dishes never cover more dishes than the line has (reversed ones
-- left out). The Order's disposition lock taken by the trigger above is held.
CREATE OR REPLACE FUNCTION rms_ordering.validate_order_item_price_reduction_line() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
 line_quantity integer;
 line_count bigint;
 line_comped bigint;
 line_whole boolean;
BEGIN
 SELECT quantity INTO line_quantity FROM rms_ordering.order_item
  WHERE brand_id=NEW.brand_id AND store_id=NEW.store_id AND order_id=NEW.order_id
   AND order_item_id=NEW.order_item_id;
 SELECT count(*), COALESCE(sum(comped_quantity),0), COALESCE(bool_or(comped_quantity IS NULL),false)
  INTO line_count, line_comped, line_whole
  FROM rms_ordering.order_item_price_reduction r WHERE brand_id=NEW.brand_id AND store_id=NEW.store_id
   AND order_item_id=NEW.order_item_id
   AND NOT EXISTS (SELECT 1 FROM rms_ordering.order_item_price_reduction_reversal v
    WHERE v.brand_id=r.brand_id AND v.store_id=r.store_id AND v.reduction_id=r.reduction_id);
 IF line_whole AND line_count > 1
 THEN RAISE EXCEPTION 'price reduction item already reduced' USING ERRCODE='23505'; END IF;
 IF line_quantity IS NULL OR line_comped > line_quantity
 THEN RAISE EXCEPTION 'price reduction covers more dishes than the line has' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION rms_ordering.validate_order_item_price_reduction_line() FROM PUBLIC;
