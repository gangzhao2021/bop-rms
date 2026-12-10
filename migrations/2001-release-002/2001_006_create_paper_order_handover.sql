-- bop-rms-migration: 1
-- owner: @rms/ordering
-- schema: rms_ordering
-- phase: expand
-- risk: low
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 60000
-- recovery: forward-fix
-- WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT, runbook gap G5): a paper order taken during an
-- outage was usually made and handed over (or served at its table) then. When staff enter it
-- afterwards they say so, and this row records it: the round (Order batch), when it was handed over
-- (the paper slip's time), who said so and when. Kitchen, Fulfillment and Dining then finish their
-- own work for that round from this fact (each in its own records, as that staff member), so it
-- never waits on the kitchen board, at Pickup or on the table. Only a round staff entered from paper
-- after an outage may have one (the counter order or table round entry says so); one per round.
-- Append-only. Grants: api SELECT/INSERT (Owner standing approval 2026-10-14).
CREATE TABLE rms_ordering.paper_order_handover (
 brand_id platform_helpers.uuid_v7 NOT NULL,
 store_id platform_helpers.uuid_v7 NOT NULL,
 order_id platform_helpers.uuid_v7 NOT NULL,
 order_batch_id platform_helpers.uuid_v7 NOT NULL,
 order_type text NOT NULL CHECK (order_type IN ('Pickup','DineIn')),
 handed_over_at timestamptz NOT NULL
  CHECK (isfinite(handed_over_at) AND handed_over_at=date_trunc('milliseconds',handed_over_at)),
 actor_id platform_helpers.uuid_v7 NOT NULL,
 recorded_at timestamptz NOT NULL
  CHECK (isfinite(recorded_at) AND recorded_at=date_trunc('milliseconds',recorded_at)),
 audit_id platform_helpers.uuid_v7 NOT NULL UNIQUE,
 PRIMARY KEY (brand_id,store_id,order_batch_id),
 -- Handed over during the outage: before it was entered, within the 3-day back-entry window.
 CONSTRAINT paper_order_handover_time_check CHECK (
  handed_over_at <= recorded_at AND recorded_at - handed_over_at <= interval '72 hours'
 )
);
CREATE INDEX paper_order_handover_recorded_idx
 ON rms_ordering.paper_order_handover (brand_id,store_id,recorded_at);
CREATE INDEX paper_order_handover_order_idx
 ON rms_ordering.paper_order_handover (brand_id,store_id,order_id);

-- The round is one staff entered from paper after an outage: a counter order (its counter Cart's
-- entry) or a table round (its guest session's entry), of this Order and type.
CREATE FUNCTION rms_ordering.check_paper_order_handover() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM rms_ordering.order_batch b
   JOIN rms_ordering.order_header h ON h.brand_id=b.brand_id AND h.store_id=b.store_id
    AND h.order_id=b.order_id
   WHERE b.brand_id=NEW.brand_id AND b.store_id=NEW.store_id AND b.order_batch_id=NEW.order_batch_id
     AND b.order_id=NEW.order_id AND h.order_type=NEW.order_type
     AND (
      (NEW.order_type='Pickup' AND EXISTS (
        SELECT 1 FROM rms_ordering.counter_order_entry e
         WHERE e.brand_id=b.brand_id AND e.store_id=b.store_id AND e.cart_id=b.source_cart_id
           AND e.recorded_after_outage))
      OR (NEW.order_type='DineIn' AND EXISTS (
        SELECT 1 FROM rms_ordering.staff_dining_round_entry e
         WHERE e.brand_id=b.brand_id AND e.store_id=b.store_id
           AND e.guest_session_id=b.submitted_by_actor_id AND e.recorded_after_outage))
     )
 ) THEN
  RAISE EXCEPTION 'paper order handover is not for a round entered from paper' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION rms_ordering.check_paper_order_handover() FROM PUBLIC;
CREATE TRIGGER paper_order_handover_check BEFORE INSERT ON rms_ordering.paper_order_handover
 FOR EACH ROW EXECUTE FUNCTION rms_ordering.check_paper_order_handover();

CREATE FUNCTION rms_ordering.reject_paper_order_handover_mutation() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
 RAISE EXCEPTION 'append-only paper order handover' USING ERRCODE='55000';
END;
$$;
REVOKE ALL ON FUNCTION rms_ordering.reject_paper_order_handover_mutation() FROM PUBLIC;
CREATE TRIGGER paper_order_handover_no_mutation BEFORE UPDATE OR DELETE ON rms_ordering.paper_order_handover
 FOR EACH ROW EXECUTE FUNCTION rms_ordering.reject_paper_order_handover_mutation();
CREATE TRIGGER paper_order_handover_no_truncate BEFORE TRUNCATE ON rms_ordering.paper_order_handover
 FOR EACH STATEMENT EXECUTE FUNCTION rms_ordering.reject_paper_order_handover_mutation();
ALTER TABLE rms_ordering.paper_order_handover ENABLE ROW LEVEL SECURITY;
ALTER TABLE rms_ordering.paper_order_handover FORCE ROW LEVEL SECURITY;
CREATE POLICY paper_order_handover_scope ON rms_ordering.paper_order_handover
 USING (brand_id=platform_helpers.current_brand_id() AND store_id=platform_helpers.current_store_id())
 WITH CHECK (brand_id=platform_helpers.current_brand_id() AND store_id=platform_helpers.current_store_id());
REVOKE ALL ON TABLE rms_ordering.paper_order_handover FROM PUBLIC;
