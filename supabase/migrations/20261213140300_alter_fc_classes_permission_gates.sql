-- P5 5a-2: the gates of the classes routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_classes_check_create_class.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
CREATE OR REPLACE FUNCTION public.fc_classes_check_create_class() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.fc_accounts_check_permission('teach.personal')
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_create_class() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_check_create_class() TO authenticated;

comment on function public.fc_classes_check_create_class() is '
domain: classes
primary_entity: create_class
purpose: Check create class
reads: none
writes: none
access: authenticated
sync_impact: none
';
