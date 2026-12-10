-- bop-rms-migration: 1
-- owner: @rms/fulfillment
-- schema: rms_fulfillment
-- phase: expand
-- risk: low
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 60000
-- recovery: forward-fix
-- WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT, runbook gap G5): a counter order taken on paper
-- during an outage was handed to its customer then. When staff enter it afterwards and say so
-- (Ordering's paper order handover), Fulfillment records the handover once the order is ready, in
-- that staff member's name, as what it is: HandedOverOnPaper, never a name or number check that
-- was not made. Like a called number, only for an order that never had a pickup code. Rows
-- recorded before this migration keep their checks and satisfy every constraint.
ALTER TABLE rms_fulfillment.pickup_in_person_verification
  DROP CONSTRAINT pickup_in_person_verification_identity_check_check;
ALTER TABLE rms_fulfillment.pickup_in_person_verification
  ADD CONSTRAINT pickup_in_person_verification_identity_check_check
    CHECK (
      identity_check IN (
        'OrderNumberAndName',
        'OrderNumberAndPhoneLast4',
        'OrderNumberCalled',
        'HandedOverOnPaper'
      )
    );
ALTER TABLE rms_fulfillment.pickup_in_person_verification
  ADD CONSTRAINT pickup_in_person_verification_handed_over_on_paper_check
    CHECK (identity_check <> 'HandedOverOnPaper' OR reason = 'ProofNotIssued');
