-- The permissions and the permissions of every role, for the permission table of the admin Roles page (P5 5b, design section 8).
-- Gated by users.view, like fc_accounts_list_roles.
-- Rollback plan: drop function public.fc_accounts_list_role_permissions();

CREATE OR REPLACE FUNCTION public.fc_accounts_list_role_permissions() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('users.view');
  return jsonb_build_object(
    'permissions', coalesce((
      select jsonb_agg(jsonb_build_object('code', p.code, 'module', p.module, 'super_only', p.super_only) order by p.code)
      from public.permissions p
    ), '[]'::jsonb),
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'code', r.code,
        'permissions', coalesce((select jsonb_agg(rp.permission_code order by rp.permission_code) from public.role_permissions rp where rp.role_code = r.code), '[]'::jsonb)
      ) order by r.code)
      from public.roles r
    ), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_list_role_permissions() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_list_role_permissions() TO authenticated;

comment on function public.fc_accounts_list_role_permissions() is '
domain: accounts
primary_entity: permission
purpose: The permissions and the permissions of every role, for the permission table of the Roles page (P5 5b); users.view
reads: permissions, roles, role_permissions
writes: none
access: authenticated
sync_impact: none
';
