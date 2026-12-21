-- Deleting a custom role revokes it from every holder (P5 5c, Q6); the audit row lists the holders.
-- Rollback: drop function public.fc_accounts_delete_role(text).

CREATE OR REPLACE FUNCTION public.fc_accounts_delete_role(p_code text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_role public.roles%rowtype;
  v_permissions text[];
  v_holders uuid[];
begin
  perform public.fc_accounts_assert_permission('roles.manage');
  select * into v_role from public.roles r where r.code = p_code for update;
  if not found then
    raise exception 'unknown role %', coalesce(p_code, 'null') using errcode = '22023';
  end if;
  if v_role.is_system then
    raise exception 'a system role is not deleted' using errcode = '23514';
  end if;
  if not (select public.fc_accounts_check_role_covered(p_code)) then
    raise exception 'the role holds a permission the actor lacks' using errcode = '42501';
  end if;
  select array_agg(rp.permission_code order by rp.permission_code) into v_permissions
  from public.role_permissions rp where rp.role_code = p_code;
  with revoked as (
    delete from public.user_roles ur where ur.role_code = p_code returning ur.user_id
  )
  select array_agg(r.user_id order by r.user_id) into v_holders from revoked r;
  delete from public.roles where code = p_code;
  perform public.fc_admin_write_audit('role.deleted', 'role', p_code,
    jsonb_build_object('role', v_role.name, 'description', v_role.description,
      'permissions', to_jsonb(coalesce(v_permissions, '{}'::text[])), 'holders', to_jsonb(coalesce(v_holders, '{}'::uuid[]))),
    null);
  return coalesce(cardinality(v_holders), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_delete_role(p_code text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_delete_role(p_code text) TO authenticated;

comment on function public.fc_accounts_delete_role(p_code text) is '
domain: accounts
primary_entity: role
purpose: Delete a custom role and revoke it from every holder (P5 5c, Q6); roles.manage and every permission of the role; returns the number of holders who lost it
reads: roles, role_permissions
writes: user_roles, roles, role_permissions, admin_audit_logs
access: authenticated
sync_impact: none
';
