-- bop-rms-migration: 1
-- owner: @bop/membership
-- schema: bop_membership
-- phase: expand
-- risk: medium
-- transaction: required
-- lock-timeout-ms: 5000
-- statement-timeout-ms: 60000
-- recovery: forward-fix
-- WP-2423 item 13 ② (DEC-MERCHANT-DATA-EXPORT-RETIRE, coordinator decision 2026-12-10): when a
-- merchant leaves BOP, the display names its staff were shown by are removed. Every version of a
-- member's profile keeps its membership, version, who changed it and when; only the name becomes
-- the fixed text '已删除的员工'. Removal is the only change a profile version still accepts, once,
-- and only together with an append-only evidence row (which version, when, which policy and which
-- BOP operator action) that never holds the removed name. Orders, payments and audit keep the
-- member's reference, not the name.
CREATE TABLE bop_membership.member_profile_erasure (
 brand_id platform_helpers.uuid_v7 NOT NULL,
 membership_id platform_helpers.uuid_v7 NOT NULL,
 version integer NOT NULL CHECK (version > 0),
 erasure_id platform_helpers.uuid_v7 NOT NULL UNIQUE,
 policy_code text NOT NULL CHECK (policy_code = 'MERCHANT_RETIRED'),
 erased_by_actor_id platform_helpers.uuid_v7 NOT NULL,
 erased_at timestamptz NOT NULL
  CHECK (isfinite(erased_at) AND erased_at = date_trunc('milliseconds', erased_at)),
 PRIMARY KEY (membership_id, version),
 CONSTRAINT member_profile_erasure_version_fkey FOREIGN KEY (membership_id, version)
  REFERENCES bop_membership.member_profile_version (membership_id, version)
);

CREATE FUNCTION bop_membership.check_member_profile_erasure() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM bop_membership.member_profile_version p
  WHERE p.membership_id = NEW.membership_id AND p.version = NEW.version AND p.brand_id = NEW.brand_id
   AND p.changed_at <= NEW.erased_at
 ) THEN
  RAISE EXCEPTION 'member profile erasure does not match its profile version' USING ERRCODE = '23514';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION bop_membership.check_member_profile_erasure() FROM PUBLIC;
CREATE TRIGGER member_profile_erasure_check BEFORE INSERT ON bop_membership.member_profile_erasure
 FOR EACH ROW EXECUTE FUNCTION bop_membership.check_member_profile_erasure();

CREATE FUNCTION bop_membership.reject_member_profile_erasure_mutation() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
 RAISE EXCEPTION 'append-only member profile erasure evidence' USING ERRCODE = '55000';
END;
$$;
REVOKE ALL ON FUNCTION bop_membership.reject_member_profile_erasure_mutation() FROM PUBLIC;
CREATE TRIGGER member_profile_erasure_no_mutation BEFORE UPDATE OR DELETE ON bop_membership.member_profile_erasure
 FOR EACH ROW EXECUTE FUNCTION bop_membership.reject_member_profile_erasure_mutation();
CREATE TRIGGER member_profile_erasure_no_truncate BEFORE TRUNCATE ON bop_membership.member_profile_erasure
 FOR EACH STATEMENT EXECUTE FUNCTION bop_membership.reject_member_profile_erasure_mutation();

ALTER TABLE bop_membership.member_profile_erasure ENABLE ROW LEVEL SECURITY;
ALTER TABLE bop_membership.member_profile_erasure FORCE ROW LEVEL SECURITY;
CREATE POLICY member_profile_erasure_scope ON bop_membership.member_profile_erasure
 USING (brand_id = platform_helpers.current_brand_id())
 WITH CHECK (brand_id = platform_helpers.current_brand_id());
REVOKE ALL ON TABLE bop_membership.member_profile_erasure FROM PUBLIC;

-- Profile versions stay append-only, except this one change: with its evidence row present, the
-- name becomes '已删除的员工' and nothing else moves. Any other UPDATE or a DELETE is still refused.
CREATE FUNCTION bop_membership.guard_member_profile_update() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
 IF TG_OP = 'UPDATE'
  AND (NEW.membership_id, NEW.version, NEW.brand_id, NEW.actor_id, NEW.operation_id,
       NEW.changed_by, NEW.changed_at, NEW.data_classification)
   IS NOT DISTINCT FROM
      (OLD.membership_id, OLD.version, OLD.brand_id, OLD.actor_id, OLD.operation_id,
       OLD.changed_by, OLD.changed_at, OLD.data_classification)
  AND OLD.display_name <> '已删除的员工'
  AND NEW.display_name = '已删除的员工'
  AND EXISTS (
   SELECT 1 FROM bop_membership.member_profile_erasure e
   WHERE e.membership_id = OLD.membership_id AND e.version = OLD.version AND e.brand_id = OLD.brand_id)
 THEN
  RETURN NEW;
 END IF;
 RAISE EXCEPTION 'Member profile versions are append-only' USING ERRCODE = '55000';
END;
$$;
REVOKE ALL ON FUNCTION bop_membership.guard_member_profile_update() FROM PUBLIC;
DROP TRIGGER member_profile_version_append_only ON bop_membership.member_profile_version;
CREATE TRIGGER member_profile_version_append_only
 BEFORE UPDATE OR DELETE ON bop_membership.member_profile_version
 FOR EACH ROW EXECUTE FUNCTION bop_membership.guard_member_profile_update();
