-- bop-rms-migration: 1
-- owner: @bop/permission
-- schema: bop_permission
-- phase: expand
-- risk: medium
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 60000
-- recovery: forward-fix
-- WP-2423 item 19, DEC-BRAND-ROLE-EDITING (coordinator decision, the Owner may overrule it; Owner
-- standing approval 2026-10-14): a Brand Owner edits the Brand's roles, so a BOP upgrade offers
-- what a Brand preset gained or no longer has, as it does for a Store's. "Keep mine" for a Brand
-- role is the Brand's, recorded with no Store (store_id null), against the Brand preset version the
-- offer was made from. Store rows are unchanged: still one Store, read and written only there.
-- Append-only as before (no row is changed or removed).
ALTER TABLE bop_permission.role_preset_offer_decision ALTER COLUMN store_id DROP NOT NULL;

-- The decision names a BOP preset version of the same role at the same scope (Store or Brand).
CREATE OR REPLACE FUNCTION bop_permission.check_role_preset_offer_decision() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
SET row_security = off
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM bop_permission.role_administration_version v
    WHERE v.brand_id = NEW.brand_id AND v.administration_reference = NEW.administration_reference
      AND v.version = NEW.preset_version AND v.role_id = NEW.role_id
      AND v.store_id IS NOT DISTINCT FROM NEW.store_id
      AND v.role_type = 'System'
  ) THEN
    RAISE EXCEPTION 'role preset offer decision must name a preset version of the role' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION bop_permission.check_role_preset_offer_decision() FROM PUBLIC;

-- A Brand row is read and written at any Store of the Brand (as the Brand's roles are); a Store row
-- only at its Store.
DROP POLICY role_preset_offer_decision_scope ON bop_permission.role_preset_offer_decision;
CREATE POLICY role_preset_offer_decision_scope ON bop_permission.role_preset_offer_decision
  USING (brand_id = platform_helpers.current_brand_id()
    AND (store_id IS NULL OR store_id = platform_helpers.current_store_id()))
  WITH CHECK (brand_id = platform_helpers.current_brand_id()
    AND (store_id IS NULL OR store_id = platform_helpers.current_store_id()));
