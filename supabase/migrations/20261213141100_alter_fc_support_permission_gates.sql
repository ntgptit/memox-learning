-- P5 5a-2: the gates of the support routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_support_check_agent.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
CREATE OR REPLACE FUNCTION public.fc_support_check_agent() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select public.fc_accounts_check_permission('support.answer')), false)
$$;

REVOKE ALL ON FUNCTION public.fc_support_check_agent() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_check_agent() TO authenticated;

comment on function public.fc_support_check_agent() is '
domain: support
primary_entity: agent
purpose: True when the caller may read and answer every support conversation (admin or super_admin)
reads: user_roles
writes: none
access: authenticated
sync_impact: none
';
