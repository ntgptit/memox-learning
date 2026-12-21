-- Description and default value of a setting, edited by an admin on the settings page (P3b, ADM-CFG-01); the key list and is_public stay migration-only (ADM-CFG-03).
-- Rollback plan: drop function public.fc_admin_set_setting_details(text, text, jsonb);

CREATE OR REPLACE FUNCTION public.fc_admin_set_setting_details(p_key text, p_description text, p_default_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_setting public.app_settings;
  v_description text := btrim(coalesce(p_description, ''));
begin
  if not (select public.fc_accounts_check_admin()) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select * into v_setting from public.app_settings where key = p_key for no key update;
  if not found then
    raise exception 'unknown setting %', p_key using errcode = '22023';
  end if;
  if char_length(v_description) > 300 then
    raise exception 'the description is at most 300 characters' using errcode = '22023';
  end if;
  if p_default_value is null or jsonb_typeof(p_default_value) is distinct from v_setting.value_type then
    raise exception 'setting % expects a % default', p_key, v_setting.value_type using errcode = '22023';
  end if;
  if v_description = v_setting.description and p_default_value = v_setting.default_value then
    return;
  end if;
  update public.app_settings set description = v_description, default_value = p_default_value, updated_at = now(), updated_by = (select auth.uid()) where key = p_key;
  perform public.fc_admin_write_audit(
    'setting.details_changed', 'setting', p_key,
    jsonb_build_object('description', v_setting.description, 'default_value', v_setting.default_value),
    jsonb_build_object('description', v_description, 'default_value', p_default_value)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_set_setting_details(p_key text, p_description text, p_default_value jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_set_setting_details(p_key text, p_description text, p_default_value jsonb) TO authenticated;

comment on function public.fc_admin_set_setting_details(p_key text, p_description text, p_default_value jsonb) is '
domain: admin
primary_entity: setting
purpose: Set the description and default value of an existing setting; never its value, its key or its public flag (ADM-CFG-01, ADM-CFG-03); audited
reads: app_settings
writes: app_settings, admin_audit_logs
access: authenticated
sync_impact: none
';
