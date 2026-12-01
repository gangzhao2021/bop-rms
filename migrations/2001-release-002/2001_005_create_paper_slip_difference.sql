-- bop-rms-migration: 1
-- owner: @rms/payment
-- schema: rms_payment
-- phase: expand
-- risk: low
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 60000
-- recovery: forward-fix
-- WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT, runbook gap G4): a paper order taken during an outage is
-- entered afterwards at the server's total, but the card machine (or the cash drawer) took what the
-- paper slip says. When the two differ (a price changed since the slip was written, or staff charged
-- a wrong amount), the payment is still recorded at the server's total and this row records the
-- difference: what the slip took, the server's amount, the signed difference, why, who recorded it
-- and whether a manager did (required above a 5 dollar difference). The order lines and the payment
-- never change; the day's card-machine and cash nets add the difference, so they match the machine's
-- batch and the drawer. One row per payment, written with it in the same transaction. Append-only.
CREATE TABLE rms_payment.paper_slip_difference (
 tenant_id platform_helpers.uuid_v7 NOT NULL,
 brand_id platform_helpers.uuid_v7 NOT NULL,
 store_id platform_helpers.uuid_v7 NOT NULL,
 card_machine_payment_id platform_helpers.uuid_v7 NOT NULL,
 order_id platform_helpers.uuid_v7 NOT NULL,
 tender text NOT NULL CHECK (tender IN ('CardMachine','Cash')),
 slip_taken_minor bigint NOT NULL CHECK (slip_taken_minor > 0 AND slip_taken_minor <= 100000000),
 system_taken_minor bigint NOT NULL CHECK (system_taken_minor > 0),
 difference_minor bigint NOT NULL CHECK (
  difference_minor <> 0 AND difference_minor = slip_taken_minor - system_taken_minor
 ),
 currency_code text NOT NULL CHECK (currency_code = 'CAD'),
 reason_code text NOT NULL CHECK (reason_code IN ('PriceChanged','ChargedWrongAmount')),
 approval text NOT NULL CHECK (approval IN ('WithinStaffLimit','Manager')),
 actor_id platform_helpers.uuid_v7 NOT NULL,
 recorded_at timestamptz NOT NULL CHECK (isfinite(recorded_at) AND recorded_at=date_trunc('milliseconds',recorded_at)),
 audit_id platform_helpers.uuid_v7 NOT NULL UNIQUE,
 PRIMARY KEY (brand_id,store_id,card_machine_payment_id),
 CONSTRAINT paper_slip_difference_payment_fk FOREIGN KEY (brand_id,store_id,card_machine_payment_id)
  REFERENCES rms_payment.card_machine_payment (brand_id,store_id,card_machine_payment_id),
 -- Up to 5 dollars either way any staff member who enters paper orders records; more is a manager's.
 CONSTRAINT paper_slip_difference_staff_limit CHECK (approval = 'Manager' OR abs(difference_minor) <= 500),
 -- Never more than the order again (a slip of twice the order is a typing mistake, not a price).
 CONSTRAINT paper_slip_difference_bound CHECK (slip_taken_minor <= 2 * system_taken_minor),
 CONSTRAINT paper_slip_difference_cash_nickels CHECK (tender = 'CardMachine' OR slip_taken_minor % 5 = 0)
);
CREATE INDEX paper_slip_difference_order_idx ON rms_payment.paper_slip_difference (brand_id,store_id,order_id);

-- The difference belongs to the paper payment recorded with it: same order, tender, amount taken,
-- recorder and time, and only a payment entered after an outage has one.
CREATE FUNCTION rms_payment.check_paper_slip_difference() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM rms_payment.card_machine_payment p
   WHERE p.brand_id=NEW.brand_id AND p.store_id=NEW.store_id
     AND p.card_machine_payment_id=NEW.card_machine_payment_id
     AND p.tenant_id=NEW.tenant_id AND p.order_id=NEW.order_id AND p.tender=NEW.tender
     AND p.recording_reason='RecordedAfterOutage'
     AND p.total_minor + p.rounding_minor = NEW.system_taken_minor
     AND p.actor_id=NEW.actor_id AND p.recorded_at=NEW.recorded_at
 ) THEN
  RAISE EXCEPTION 'paper slip difference does not match its payment' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION rms_payment.check_paper_slip_difference() FROM PUBLIC;
CREATE TRIGGER paper_slip_difference_check BEFORE INSERT ON rms_payment.paper_slip_difference
 FOR EACH ROW EXECUTE FUNCTION rms_payment.check_paper_slip_difference();

CREATE FUNCTION rms_payment.reject_paper_slip_difference_mutation() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN RAISE EXCEPTION 'append-only paper slip difference' USING ERRCODE='55000'; END;
$$;
REVOKE ALL ON FUNCTION rms_payment.reject_paper_slip_difference_mutation() FROM PUBLIC;
CREATE TRIGGER paper_slip_difference_no_mutation BEFORE UPDATE OR DELETE ON rms_payment.paper_slip_difference
 FOR EACH ROW EXECUTE FUNCTION rms_payment.reject_paper_slip_difference_mutation();
CREATE TRIGGER paper_slip_difference_no_truncate BEFORE TRUNCATE ON rms_payment.paper_slip_difference
 FOR EACH STATEMENT EXECUTE FUNCTION rms_payment.reject_paper_slip_difference_mutation();
ALTER TABLE rms_payment.paper_slip_difference ENABLE ROW LEVEL SECURITY;
ALTER TABLE rms_payment.paper_slip_difference FORCE ROW LEVEL SECURITY;
CREATE POLICY paper_slip_difference_scope ON rms_payment.paper_slip_difference
 USING (brand_id=platform_helpers.current_brand_id() AND store_id=platform_helpers.current_store_id())
 WITH CHECK (brand_id=platform_helpers.current_brand_id() AND store_id=platform_helpers.current_store_id());
REVOKE ALL ON TABLE rms_payment.paper_slip_difference FROM PUBLIC;
