CREATE OR REPLACE FUNCTION public.fc_admin_set_setting(p_key text, p_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_setting public.app_settings;
begin
  if not (select public.fc_accounts_check_permission('settings.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select * into v_setting from public.app_settings where key = p_key for update;
  if not found then
    raise exception 'unknown setting %', p_key using errcode = '22023';
  end if;
  if p_value is null or jsonb_typeof(p_value) is distinct from v_setting.value_type then
    raise exception 'setting % expects a %', p_key, v_setting.value_type using errcode = '22023';
  end if;
  if p_value = v_setting.value then
    return;
  end if;
  update public.app_settings set value = p_value, updated_at = now(), updated_by = (select auth.uid()) where key = p_key;
  perform public.fc_admin_write_audit('setting.changed', 'setting', p_key, jsonb_build_object('value', v_setting.value), jsonb_build_object('value', p_value));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_set_setting(p_key text, p_value jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_set_setting(p_key text, p_value jsonb) TO authenticated;

comment on function public.fc_admin_set_setting(p_key text, p_value jsonb) is '
domain: admin
primary_entity: setting
purpose: Set setting
reads: app_settings
writes: app_settings
access: authenticated
sync_impact: none
';
