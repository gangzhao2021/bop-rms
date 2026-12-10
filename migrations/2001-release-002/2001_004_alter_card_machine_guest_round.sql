-- bop-rms-migration: 1
-- owner: @rms/payment
-- schema: rms_payment
-- phase: expand
-- risk: medium
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 60000
-- recovery: forward-fix
-- WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT, runbook gap G13): staff may take a guest's
-- unpaid round of a pay-first table on the Store's card machine or in cash, without cancelling and
-- retyping it. Such a round may already have an online Payment Intent whose phone payment never
-- went through (the card provider could not start it, the card was declined, or the guest gave up
-- and the attempt was cancelled with the provider). One way to pay a Batch still holds:
-- 1. a card-machine record is refused while any online intent of the Batch has succeeded, or has
--    an attempt that may still take money: its latest attempt has no Failed terminal fact and the
--    card provider created it (a Snapshot observation), so the guest may hold its card form;
-- 2. an attempt the provider never created for us (its create failed, timed out or is still
--    running: no Snapshot observation) never gave the guest a card form, since the hand-off needs a
--    recorded RequiresCustomerAction Snapshot. It does not block the record, so staff can take a
--    round while the card provider is down. Once the record exists, no hand-off Snapshot
--    (RequiresCustomerAction) is recorded for the Batch any more, so such an attempt never reaches
--    the guest;
-- 3. once a card-machine record exists, no further online attempt (a card retry) of that Batch
--    can be opened, so the guest can no longer pay it on their phone;
-- 4. an online intent is never created once the Batch was paid on the machine (unchanged).
-- Every side takes the same Batch lock, so when a phone payment and the staff record race exactly
-- one wins. The refusals name their constraint: card_machine_payment_online_exclusive (the staff
-- command tells staff the phone payment is still open) and card_machine_payment_recorded (the
-- guest's phone is told staff already took payment for the round). Append-only; earlier records
-- are never changed. Grants: none new (the functions are SECURITY DEFINER and only read Payment's
-- own tables).
CREATE OR REPLACE FUNCTION rms_payment.check_card_machine_payment_exclusive() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('CardMachineBatch:'||NEW.brand_id||':'||NEW.store_id||':'||NEW.order_batch_id,0));
 IF TG_TABLE_NAME = 'card_machine_payment' THEN
  IF EXISTS (
   SELECT 1 FROM rms_payment.payment_intent i
   WHERE i.brand_id=NEW.brand_id AND i.store_id=NEW.store_id AND i.order_id=NEW.order_id
    AND i.order_batch_id=NEW.order_batch_id
    AND (
     EXISTS (
      SELECT 1 FROM rms_payment.payment_terminal_fact f
      WHERE f.brand_id=i.brand_id AND f.store_id=i.store_id AND f.payment_intent_id=i.payment_intent_id
       AND f.terminal_outcome='Succeeded')
     OR EXISTS (
      SELECT 1 FROM rms_payment.payment_attempt a
      WHERE a.brand_id=i.brand_id AND a.store_id=i.store_id AND a.payment_intent_id=i.payment_intent_id
       AND a.attempt_number=(
        SELECT max(l.attempt_number) FROM rms_payment.payment_attempt l
        WHERE l.brand_id=i.brand_id AND l.store_id=i.store_id AND l.payment_intent_id=i.payment_intent_id)
       AND EXISTS (
        SELECT 1 FROM rms_payment.payment_provider_observation o
        WHERE o.brand_id=a.brand_id AND o.store_id=a.store_id AND o.payment_intent_id=a.payment_intent_id
         AND o.payment_attempt_id=a.payment_attempt_id AND o.observation_kind='Snapshot')
       AND NOT EXISTS (
        SELECT 1 FROM rms_payment.payment_terminal_fact f
        WHERE f.brand_id=a.brand_id AND f.store_id=a.store_id AND f.payment_intent_id=a.payment_intent_id
         AND f.payment_attempt_id=a.payment_attempt_id AND f.terminal_outcome='Failed'))
    )) THEN
   RAISE EXCEPTION 'batch already has an online payment'
    USING ERRCODE='23514', CONSTRAINT='card_machine_payment_online_exclusive';
  END IF;
  IF (NEW.preparation_json->>'orderReference') IS DISTINCT FROM NEW.order_id::text
   OR (NEW.preparation_json->>'orderBatchReference') IS DISTINCT FROM NEW.order_batch_id::text
   OR (NEW.preparation_json->>'submissionReference') IS DISTINCT FROM NEW.submission_id::text
   OR (NEW.preparation_json->>'brandReference') IS DISTINCT FROM NEW.brand_id::text
   OR (NEW.preparation_json->>'storeReference') IS DISTINCT FROM NEW.store_id::text
   OR (NEW.preparation_json#>>'{total,amountMinor}') IS DISTINCT FROM NEW.total_minor::text
   OR (NEW.preparation_json#>>'{tip,amountMinor}') IS DISTINCT FROM NEW.tip_minor::text
   OR (NEW.preparation_json#>>'{orderAllocation,amountMinor}') IS DISTINCT FROM NEW.order_allocation_minor::text THEN
   RAISE EXCEPTION 'card machine payment does not match its preparation' USING ERRCODE='23514';
  END IF;
 ELSIF EXISTS (SELECT 1 FROM rms_payment.card_machine_payment c WHERE c.brand_id=NEW.brand_id
   AND c.store_id=NEW.store_id AND c.order_id=NEW.order_id AND c.order_batch_id=NEW.order_batch_id) THEN
  RAISE EXCEPTION 'batch was paid on the card machine'
   USING ERRCODE='23514', CONSTRAINT='card_machine_payment_recorded';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION rms_payment.check_card_machine_payment_exclusive() FROM PUBLIC;

-- A card retry (a later attempt of the intent) is refused once the Batch was paid on the machine.
CREATE FUNCTION rms_payment.check_payment_attempt_card_machine() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE intent rms_payment.payment_intent%ROWTYPE;
BEGIN
 SELECT * INTO intent FROM rms_payment.payment_intent
  WHERE payment_intent_id=NEW.payment_intent_id AND brand_id=NEW.brand_id AND store_id=NEW.store_id;
 IF NOT FOUND THEN
  RETURN NEW;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('CardMachineBatch:'||intent.brand_id||':'||intent.store_id||':'||intent.order_batch_id,0));
 IF EXISTS (SELECT 1 FROM rms_payment.card_machine_payment c WHERE c.brand_id=intent.brand_id
   AND c.store_id=intent.store_id AND c.order_id=intent.order_id AND c.order_batch_id=intent.order_batch_id) THEN
  RAISE EXCEPTION 'batch was paid on the card machine'
   USING ERRCODE='23514', CONSTRAINT='card_machine_payment_recorded';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION rms_payment.check_payment_attempt_card_machine() FROM PUBLIC;
CREATE TRIGGER payment_attempt_card_machine_exclusive BEFORE INSERT ON rms_payment.payment_attempt
 FOR EACH ROW EXECUTE FUNCTION rms_payment.check_payment_attempt_card_machine();

-- A card form is handed to the guest only from a recorded RequiresCustomerAction Snapshot of the
-- latest attempt. Once the Batch was paid on the machine, none is recorded any more: an attempt
-- whose create was still running or unanswered when staff recorded the round never reaches the
-- guest. Every other observation (declined, cancelled, captured) is still recorded as it is.
CREATE FUNCTION rms_payment.check_payment_observation_card_machine() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE intent rms_payment.payment_intent%ROWTYPE;
BEGIN
 IF NEW.observation_kind IS DISTINCT FROM 'Snapshot'
   OR NEW.normalized_status IS DISTINCT FROM 'RequiresCustomerAction' THEN
  RETURN NEW;
 END IF;
 SELECT * INTO intent FROM rms_payment.payment_intent
  WHERE payment_intent_id=NEW.payment_intent_id AND brand_id=NEW.brand_id AND store_id=NEW.store_id;
 IF NOT FOUND THEN
  RETURN NEW;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('CardMachineBatch:'||intent.brand_id||':'||intent.store_id||':'||intent.order_batch_id,0));
 IF EXISTS (SELECT 1 FROM rms_payment.card_machine_payment c WHERE c.brand_id=intent.brand_id
   AND c.store_id=intent.store_id AND c.order_id=intent.order_id AND c.order_batch_id=intent.order_batch_id) THEN
  RAISE EXCEPTION 'batch was paid on the card machine'
   USING ERRCODE='23514', CONSTRAINT='card_machine_payment_recorded';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION rms_payment.check_payment_observation_card_machine() FROM PUBLIC;
CREATE TRIGGER payment_observation_card_machine_exclusive BEFORE INSERT ON rms_payment.payment_provider_observation
 FOR EACH ROW EXECUTE FUNCTION rms_payment.check_payment_observation_card_machine();
