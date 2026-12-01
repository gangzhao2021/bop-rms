-- bop-rms-migration: 1
-- owner: @rms/ordering
-- schema: rms_ordering
-- phase: expand
-- risk: low
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 600000
-- recovery: forward-fix
-- WP-2423 batch 69 (inventory 2026-11-30): the Orders screen lists, every few seconds, the Orders
-- of the tables still seated from an earlier business day, found by their dining sessions. This
-- index leads with the Store and ends with the dining session, so that read takes each seated
-- table's Order by its key instead of reading every Order the Store ever took. Pickups (no dining
-- session) are left out of it.
-- Index only: no row is changed or removed, no grant changes (Owner standing approval
-- 2026-10-14, WP-2423).
CREATE INDEX order_header_store_dining_session_idx
  ON rms_ordering.order_header (brand_id, store_id, dining_session_id)
  WHERE dining_session_id IS NOT NULL;
