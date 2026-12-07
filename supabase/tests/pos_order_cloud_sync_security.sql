-- Run in Supabase SQL Editor after Phase 1 POS cloud sync migration.
-- Negative authorization test: a UUID without an active staff profile must be rejected.
DO $$
BEGIN
  PERFORM public.record_pos_order(
    '{"clientOrderId":"test-cloud-sync-guard-0001","total":1,"items":[{"name":"Test","quantity":1,"unitPrice":1}]}'::jsonb,
    '00000000-0000-0000-0000-000000000001'::uuid
  );
  RAISE EXCEPTION 'FAIL: unauthorized sync unexpectedly succeeded';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM = 'active_staff_profile_required' THEN
      RAISE NOTICE 'PASS: users without active staff profile are rejected';
    ELSE
      RAISE;
    END IF;
END $$;

-- Expected: service_role_can_execute=true, authenticated_can_execute=false.
SELECT
  has_function_privilege('service_role','public.record_pos_order(jsonb,uuid)','EXECUTE') AS service_role_can_execute,
  has_function_privilege('authenticated','public.record_pos_order(jsonb,uuid)','EXECUTE') AS authenticated_can_execute;
