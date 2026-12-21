-- Permission checks (P5 5a-1, docs/plans/2026-12-12-admin-permissions-design.md section 6.2): check for an explicit actor (Edge Functions),
-- check and assert for the signed-in account (the gates of 5a-2), list my permissions (the client, 5b). No gate uses them yet.
-- Rollback plan: drop function public.fc_accounts_list_my_permissions(), public.fc_accounts_assert_permission(text), public.fc_accounts_check_permission(text), public.fc_accounts_check_actor_permission(uuid, text);

CREATE OR REPLACE FUNCTION public.fc_accounts_check_actor_permission(p_actor uuid, p_permission text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if p_permission is null or not exists (select 1 from public.permissions where code = p_permission) then
    raise exception 'unknown permission %', coalesce(p_permission, 'null') using errcode = '22023';
  end if;
  return p_actor is not null and exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role_code = ur.role_code
    where ur.user_id = p_actor and rp.permission_code = p_permission
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_actor_permission(p_actor uuid, p_permission text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_actor_permission(p_actor uuid, p_permission text) TO service_role;

comment on function public.fc_accounts_check_actor_permission(p_actor uuid, p_permission text) is '
domain: accounts
primary_entity: permission
purpose: Whether an explicit actor holds a permission through any of its roles, for Edge Functions and the permission checks (P5); an unknown permission code is an error
reads: permissions, user_roles, role_permissions
writes: none
access: service_role
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_check_permission(p_permission text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  return public.fc_accounts_check_actor_permission((select auth.uid()), p_permission);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_permission(p_permission text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_permission(p_permission text) TO authenticated;

comment on function public.fc_accounts_check_permission(p_permission text) is '
domain: accounts
primary_entity: permission
purpose: Whether the signed-in account holds a permission through any of its roles; the gate of RPCs and RLS policies from P5 on
reads: permissions, user_roles, role_permissions
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_assert_permission(p_permission text) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.fc_accounts_check_permission(p_permission) then
    raise exception 'permission % required', p_permission using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_assert_permission(p_permission text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_assert_permission(p_permission text) is '
domain: accounts
primary_entity: permission
purpose: Raise 42501 unless the signed-in account holds the permission; called first by gated RPCs (P5)
reads: permissions, user_roles, role_permissions
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_list_my_permissions() RETURNS text[]
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(array_agg(distinct rp.permission_code order by rp.permission_code), '{}')
  from public.user_roles ur
  join public.role_permissions rp on rp.role_code = ur.role_code
  where ur.user_id = (select auth.uid())
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_list_my_permissions() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_list_my_permissions() TO authenticated;

comment on function public.fc_accounts_list_my_permissions() is '
domain: accounts
primary_entity: permission
purpose: The permissions of the signed-in account, sorted, for the admin menu and buttons (P5 5b)
reads: user_roles, role_permissions
writes: none
access: authenticated
sync_impact: none
';

