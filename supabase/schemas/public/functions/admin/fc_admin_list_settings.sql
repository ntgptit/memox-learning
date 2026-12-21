CREATE OR REPLACE FUNCTION public.fc_admin_list_settings() RETURNS TABLE(key text, value_type text, value jsonb, default_value jsonb, description text, is_public boolean, updated_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('settings.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query
  select s.key, s.value_type, s.value, s.default_value, s.description, s.is_public, s.updated_at
  from public.app_settings s
  order by s.key;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_list_settings() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_list_settings() TO authenticated;

comment on function public.fc_admin_list_settings() is '
domain: admin
primary_entity: settings
purpose: List settings
reads: app_settings
writes: none
access: authenticated
sync_impact: none
';
