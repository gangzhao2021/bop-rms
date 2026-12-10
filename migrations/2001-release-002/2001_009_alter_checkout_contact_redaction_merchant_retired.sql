-- bop-rms-migration: 1
-- owner: @rms/ordering
-- schema: rms_ordering
-- phase: expand
-- risk: medium
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 60000
-- recovery: forward-fix
-- WP-2423 item 13 ② (DEC-MERCHANT-DATA-EXPORT-RETIRE, coordinator decision 2026-12-10): when a
-- merchant leaves BOP, the pickup contacts and receipt emails its guests gave are removed from
-- every checkout details record, with the same one-time change and evidence as the retention,
-- customer and staff removals (the checkout details guard is unchanged: contact becomes null,
-- receipt becomes "view here"). The evidence row names the policy MERCHANT_RETIRED and the BOP
-- operator action that did it, and never holds the removed value. Orders, payments and audit are
-- unchanged. Existing rows keep their own rules.
ALTER TABLE rms_ordering.checkout_contact_redaction
 DROP CONSTRAINT checkout_contact_redaction_policy;
ALTER TABLE rms_ordering.checkout_contact_redaction
 ADD CONSTRAINT checkout_contact_redaction_policy CHECK (
  (policy_code='CHECKOUT_CONTACT_RETENTION' AND retention_days BETWEEN 1 AND 3650
   AND removed_by_actor_id IS NULL)
  OR (policy_code='CUSTOMER_REQUEST' AND retention_days IS NULL AND removed_by_actor_id IS NULL)
  OR (policy_code='STAFF_ON_CUSTOMER_REQUEST' AND retention_days IS NULL
   AND removed_by_actor_id IS NOT NULL)
  OR (policy_code='MERCHANT_RETIRED' AND retention_days IS NULL
   AND removed_by_actor_id IS NOT NULL)
 );
