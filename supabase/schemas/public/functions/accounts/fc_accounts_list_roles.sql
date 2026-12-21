CREATE OR REPLACE FUNCTION public.fc_accounts_list_roles() RETURNS TABLE(code text, name text, description text, is_system boolean, holder_count bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('users.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query
  select r.code, r.name, r.description, r.is_system, (select count(*) from public.user_roles ur where ur.role_code = r.code)
  from public.roles r
  order by case r.code when 'super_admin' then 0 when 'admin' then 1 when 'editor' then 2 when 'teacher' then 3 else 4 end, r.name, r.code;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_list_roles() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_list_roles() TO authenticated;

comment on function public.fc_accounts_list_roles() is '
domain: accounts
primary_entity: roles
purpose: List roles: the system roles in a fixed order, then custom roles by name (P5 5c)
reads: user_roles, roles
writes: none
access: authenticated
sync_impact: none
';
