-- bop-rms-migration: 1
-- owner: @rms/payment
-- schema: rms_payment
-- phase: expand
-- risk: medium
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 60000
-- recovery: forward-fix
-- WP-2423 runbook gap G14 (DEC-PAYMENT-START-FAILURE-ALERT): when guests' phone payments keep
-- failing to start (the payment provider is down, or refuses this Store's payments), staff were told
-- only by the guests. The Store's alert board now says so. It reads Payment's own facts:
--  * a guest paying before ordering: each attempt's creation answer is already recorded
--    (`payment_attempt`, and a `payment_provider_observation` Failure or Snapshot);
--  * a guest paying the table's bill on their phone: an attempt is recorded only once the provider
--    created it (`dining_table_online_payment`), so a start the provider did not create left no
--    trace. It is recorded here: when it failed and the provider's normalized answer, nothing else
--    (no amount, no guest, no table, no order, no provider text). Nothing is charged on such a start.
-- Indexes let the alert read only the last hour of each Store (one read a minute per Store).
-- Append-only, Store RLS. Grants: api SELECT, INSERT (Owner standing approval 2026-10-14
-- 「我都批准，之后不需要问我」; DEC-PAYMENT-START-FAILURE-ALERT).
CREATE TABLE rms_payment.dining_table_online_payment_start_failure (
 start_failure_id platform_helpers.uuid_v7 PRIMARY KEY,
 brand_id platform_helpers.uuid_v7 NOT NULL,
 store_id platform_helpers.uuid_v7 NOT NULL,
 -- The provider's normalized answer; NoAnswer: the call ended with no answer at all.
 failure_code text NOT NULL CHECK (failure_code IN (
  'AuthenticationRequired','InvalidRequest','Conflict','RateLimited','Unavailable','Unknown','NoAnswer'
 )),
 occurred_at timestamptz NOT NULL
  CHECK (isfinite(occurred_at) AND occurred_at=date_trunc('milliseconds',occurred_at))
);
CREATE INDEX dining_table_online_payment_start_failure_recent_idx
 ON rms_payment.dining_table_online_payment_start_failure (brand_id,store_id,occurred_at);
CREATE INDEX dining_table_online_payment_created_idx
 ON rms_payment.dining_table_online_payment (brand_id,store_id,created_at);
CREATE INDEX payment_attempt_created_idx
 ON rms_payment.payment_attempt (brand_id,store_id,created_at);
CREATE INDEX payment_provider_observation_failure_recent_idx
 ON rms_payment.payment_provider_observation (brand_id,store_id,recorded_at)
 WHERE observation_kind = 'Failure';

CREATE TRIGGER dining_table_online_payment_start_failure_no_mutation BEFORE UPDATE OR DELETE
 ON rms_payment.dining_table_online_payment_start_failure
 FOR EACH ROW EXECUTE FUNCTION rms_payment.reject_dining_table_settlement_mutation();
CREATE TRIGGER dining_table_online_payment_start_failure_no_truncate BEFORE TRUNCATE
 ON rms_payment.dining_table_online_payment_start_failure
 FOR EACH STATEMENT EXECUTE FUNCTION rms_payment.reject_dining_table_settlement_mutation();
ALTER TABLE rms_payment.dining_table_online_payment_start_failure ENABLE ROW LEVEL SECURITY;
ALTER TABLE rms_payment.dining_table_online_payment_start_failure FORCE ROW LEVEL SECURITY;
CREATE POLICY dining_table_online_payment_start_failure_scope
 ON rms_payment.dining_table_online_payment_start_failure
 USING (brand_id=platform_helpers.current_brand_id() AND store_id=platform_helpers.current_store_id())
 WITH CHECK (brand_id=platform_helpers.current_brand_id() AND store_id=platform_helpers.current_store_id());
REVOKE ALL ON TABLE rms_payment.dining_table_online_payment_start_failure FROM PUBLIC;
