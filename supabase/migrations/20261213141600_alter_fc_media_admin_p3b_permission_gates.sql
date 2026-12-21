-- P5 gates for the three admin RPCs of P3b: they ask for a permission instead of the admin role (design section 5).
-- fc_media_save_media_rule, fc_media_delete_media_rule -> catalogue.manage (the media rules live on the Catalogue page, ADM-CAT-06);
-- fc_admin_set_setting_details -> settings.manage (the Settings page, ADM-CFG-03). Both permissions are held by exactly super_admin and admin,
-- the roles fc_accounts_check_admin let through, so supabase/tests/sql/support/permission-matrix.expected must match cell for cell.
-- Rollback plan: re-run the three routines of 20261212220000 / 20261212220100 (gate check_admin).

CREATE OR REPLACE FUNCTION public.fc_media_save_media_rule(p_mime text, p_kind text, p_extension text, p_max_bytes bigint, p_sniff_format text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before public.media_type_rules;
begin
  if not (select public.fc_accounts_check_permission('catalogue.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_max_bytes is null or p_max_bytes not between 1 and 524288000 then
    raise exception 'the limit is 1 byte to 500 MiB' using errcode = '22023';
  end if;
  select * into v_before from public.media_type_rules where mime_type = p_mime for no key update;
  if found then
    if v_before.kind is distinct from p_kind or v_before.extension is distinct from p_extension or v_before.sniff_format is distinct from p_sniff_format then
      raise exception 'only the limit of an existing type can change' using errcode = '22023';
    end if;
    if v_before.max_bytes = p_max_bytes then
      return;
    end if;
    update public.media_type_rules set max_bytes = p_max_bytes where mime_type = p_mime;
    perform public.fc_admin_write_audit('media.rule_updated', 'media_rule', p_mime, jsonb_build_object('max_bytes', v_before.max_bytes), jsonb_build_object('max_bytes', p_max_bytes));
    return;
  end if;
  if p_mime is null or p_extension is null or p_kind is null or p_sniff_format is null then
    raise exception 'invalid media type rule' using errcode = '22023';
  end if;
  begin
    insert into public.media_type_rules (mime_type, kind, extension, max_bytes, sniff_format) values (p_mime, p_kind, p_extension, p_max_bytes, p_sniff_format);
  exception when check_violation then
    raise exception 'invalid media type rule: the MIME type, kind, extension and checked format do not match' using errcode = '22023';
  end;
  perform public.fc_admin_write_audit('media.rule_created', 'media_rule', p_mime, null, jsonb_build_object('kind', p_kind, 'extension', p_extension, 'max_bytes', p_max_bytes, 'sniff_format', p_sniff_format));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_save_media_rule(p_mime text, p_kind text, p_extension text, p_max_bytes bigint, p_sniff_format text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_save_media_rule(p_mime text, p_kind text, p_extension text, p_max_bytes bigint, p_sniff_format text) TO authenticated;

comment on function public.fc_media_save_media_rule(p_mime text, p_kind text, p_extension text, p_max_bytes bigint, p_sniff_format text) is '
domain: media
primary_entity: media_rule
purpose: Add a media type whose MIME type is one its checked content format really is and whose top-level type is its kind (table check media_type_rules_mime_matches_format), or change the size limit of an existing one; audited (ADM-CAT-06)
reads: media_type_rules
writes: media_type_rules, admin_audit_logs
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_delete_media_rule(p_mime text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before public.media_type_rules;
begin
  if not (select public.fc_accounts_check_permission('catalogue.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select * into v_before from public.media_type_rules where mime_type = p_mime for update;
  if not found then
    raise exception 'unknown media type' using errcode = '22023';
  end if;
  if exists (select 1 from public.media_assets where mime_type = p_mime) or exists (select 1 from public.media_uploads where mime_type = p_mime) then
    raise exception 'a file or an upload uses this media type' using errcode = '23503';
  end if;
  delete from public.media_type_rules where mime_type = p_mime;
  perform public.fc_admin_write_audit('media.rule_deleted', 'media_rule', p_mime, to_jsonb(v_before) - 'mime_type', null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_delete_media_rule(p_mime text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_delete_media_rule(p_mime text) TO authenticated;

comment on function public.fc_media_delete_media_rule(p_mime text) is '
domain: media
primary_entity: media_rule
purpose: Delete a media type no file and no open upload uses; audited (ADM-CAT-06)
reads: media_type_rules, media_assets, media_uploads
writes: media_type_rules, admin_audit_logs
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_admin_set_setting_details(p_key text, p_description text, p_default_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_setting public.app_settings;
  v_description text := btrim(coalesce(p_description, ''));
begin
  if not (select public.fc_accounts_check_permission('settings.manage')) then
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

