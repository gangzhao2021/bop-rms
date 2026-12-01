-- bop-rms-migration: 1
-- owner: @rms/payment
-- schema: rms_payment
-- phase: expand
-- risk: low
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 60000
-- recovery: forward-fix
-- WP-2423 batch 72 (DEC-PAPER-SLIP-AMOUNT for table bills, v15 batch 70 live check): a pay-at-end
-- table paid on paper during an outage is entered afterwards at the bill's amount, but the card
-- machine (or the drawer) took what the paper slip says. When the two differ, the table's one
-- payment (rms_payment.dining_table_settlement) is still recorded at the bill and this row records
-- the difference, exactly as rms_payment.paper_slip_difference does for a counter payment: what the
-- slip took, the bill's amount, the signed difference, why, who recorded it and whether a manager
-- did (required above a 5 dollar difference). That table is keyed by the counter payment, so a
-- table payment's record is its sibling with the same columns and rules, as a table's refunds are
-- (dining_table_card_refund beside card_machine_refund). The bill, its rounds and the payment never
-- change; the day's card-machine and cash nets add the difference. One row per table payment (or
-- split part), written with it in the same transaction. Append-only.
CREATE TABLE rms_payment.dining_table_paper_slip_difference (
 tenant_id platform_helpers.uuid_v7 NOT NULL,
 brand_id platform_helpers.uuid_v7 NOT NULL,
 store_id platform_helpers.uuid_v7 NOT NULL,
 settlement_id platform_helpers.uuid_v7 NOT NULL
  REFERENCES rms_payment.dining_table_settlement(settlement_id),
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
 PRIMARY KEY (brand_id,store_id,settlement_id),
 -- Up to 5 dollars either way any staff member who takes table payments records; more is a manager's.
 CONSTRAINT dining_table_paper_slip_difference_staff_limit CHECK (approval = 'Manager' OR abs(difference_minor) <= 500),
 -- Never more than the bill again (a slip of twice the bill is a typing mistake, not a price).
 CONSTRAINT dining_table_paper_slip_difference_bound CHECK (slip_taken_minor <= 2 * system_taken_minor),
 CONSTRAINT dining_table_paper_slip_difference_cash_nickels CHECK (tender = 'CardMachine' OR slip_taken_minor % 5 = 0)
);
CREATE INDEX dining_table_paper_slip_difference_order_idx
 ON rms_payment.dining_table_paper_slip_difference (brand_id,store_id,order_id);

-- The difference belongs to the paper payment recorded with it: same Store, order, tender, amount
-- taken (the settlement's total, cash rounding included), recorder and time, and only a table
-- payment entered after an outage has one.
CREATE FUNCTION rms_payment.check_dining_table_paper_slip_difference() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM rms_payment.dining_table_settlement s
   WHERE s.settlement_id=NEW.settlement_id AND s.brand_id=NEW.brand_id AND s.store_id=NEW.store_id
     AND s.tenant_id=NEW.tenant_id AND s.order_id=NEW.order_id AND s.method=NEW.tender
     AND s.recording_reason='RecordedAfterOutage'
     AND s.total_minor = NEW.system_taken_minor
     AND s.actor_id=NEW.actor_id AND s.recorded_at=NEW.recorded_at
 ) THEN
  RAISE EXCEPTION 'paper slip difference does not match its table payment' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION rms_payment.check_dining_table_paper_slip_difference() FROM PUBLIC;
CREATE TRIGGER dining_table_paper_slip_difference_check BEFORE INSERT ON rms_payment.dining_table_paper_slip_difference
 FOR EACH ROW EXECUTE FUNCTION rms_payment.check_dining_table_paper_slip_difference();

CREATE TRIGGER dining_table_paper_slip_difference_no_mutation BEFORE UPDATE OR DELETE ON rms_payment.dining_table_paper_slip_difference
 FOR EACH ROW EXECUTE FUNCTION rms_payment.reject_paper_slip_difference_mutation();
CREATE TRIGGER dining_table_paper_slip_difference_no_truncate BEFORE TRUNCATE ON rms_payment.dining_table_paper_slip_difference
 FOR EACH STATEMENT EXECUTE FUNCTION rms_payment.reject_paper_slip_difference_mutation();
ALTER TABLE rms_payment.dining_table_paper_slip_difference ENABLE ROW LEVEL SECURITY;
ALTER TABLE rms_payment.dining_table_paper_slip_difference FORCE ROW LEVEL SECURITY;
CREATE POLICY dining_table_paper_slip_difference_scope ON rms_payment.dining_table_paper_slip_difference
 USING (brand_id=platform_helpers.current_brand_id() AND store_id=platform_helpers.current_store_id())
 WITH CHECK (brand_id=platform_helpers.current_brand_id() AND store_id=platform_helpers.current_store_id());
REVOKE ALL ON TABLE rms_payment.dining_table_paper_slip_difference FROM PUBLIC;
