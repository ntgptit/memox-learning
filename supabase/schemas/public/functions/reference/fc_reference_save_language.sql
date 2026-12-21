CREATE OR REPLACE FUNCTION public.fc_reference_save_language(p_id integer, p_code text, p_name text, p_native_name text, p_iso639_1 text, p_iso639_3 text, p_locale text, p_text_direction text, p_kind text, p_sort_group integer, p_importance integer, p_is_active boolean) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before public.languages;
  v_after public.languages;
  v_id integer;
begin
  if not (select public.fc_accounts_check_permission('catalogue.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_sort_group is null or p_sort_group not between 0 and 32767 or p_importance is null or p_importance not between 0 and 32767 then
    raise exception 'invalid language' using errcode = '22023';
  end if;
  v_after.code := p_code;
  v_after.name := btrim(coalesce(p_name, ''));
  v_after.native_name := btrim(coalesce(p_native_name, ''));
  v_after.iso639_1 := nullif(btrim(coalesce(p_iso639_1, '')), '');
  v_after.iso639_3 := nullif(btrim(coalesce(p_iso639_3, '')), '');
  v_after.locale := nullif(btrim(coalesce(p_locale, '')), '');
  v_after.text_direction := p_text_direction;
  v_after.kind := p_kind;
  v_after.sort_group := p_sort_group;
  v_after.importance := p_importance;
  v_after.is_active := p_is_active;
  if p_code is null or p_code !~ '^[a-z][a-z0-9_-]{1,15}$'
     or char_length(v_after.name) not between 1 and 60
     or char_length(v_after.native_name) not between 1 and 60
     or v_after.iso639_1 !~ '^[a-z]{2}$'
     or v_after.iso639_3 !~ '^[a-z]{3}$'
     or v_after.locale !~ '^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$'
     or p_text_direction is null or p_text_direction not in ('ltr', 'rtl')
     or p_kind is null or p_kind not in ('language', 'topic', 'pseudo')
     or p_is_active is null then
    raise exception 'invalid language' using errcode = '22023';
  end if;

  if p_id is null then
    lock table public.languages in share row exclusive mode;
    select coalesce(max(l.id), 999) + 1 into v_id from public.languages l where l.id >= 1000;
    if v_id > 32767 then
      raise exception 'no language id left' using errcode = '22023';
    end if;
    insert into public.languages (id, code, iso639_3, iso639_1, name, native_name, locale, sort_group, importance, text_direction, kind, is_active)
    values (v_id, p_code, v_after.iso639_3, v_after.iso639_1, v_after.name, v_after.native_name, v_after.locale, p_sort_group, p_importance, p_text_direction, p_kind, p_is_active)
    returning * into v_after;
    perform public.fc_admin_write_audit('reference.language_created', 'language', v_id::text, null, to_jsonb(v_after));
    return v_id;
  end if;

  select * into v_before from public.languages where id = p_id for no key update;
  if not found or v_before.code <> p_code then
    raise exception 'unknown language or changed code' using errcode = '22023';
  end if;
  v_after.id := p_id;
  if to_jsonb(v_after) = to_jsonb(v_before) then
    return p_id;
  end if;
  update public.languages
  set iso639_3 = v_after.iso639_3, iso639_1 = v_after.iso639_1, name = v_after.name, native_name = v_after.native_name, locale = v_after.locale,
      sort_group = p_sort_group, importance = p_importance, text_direction = p_text_direction, kind = p_kind, is_active = p_is_active
  where id = p_id;
  perform public.fc_admin_write_audit('reference.language_updated', 'language', p_id::text, to_jsonb(v_before), to_jsonb(v_after));
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_reference_save_language(p_id integer, p_code text, p_name text, p_native_name text, p_iso639_1 text, p_iso639_3 text, p_locale text, p_text_direction text, p_kind text, p_sort_group integer, p_importance integer, p_is_active boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_reference_save_language(p_id integer, p_code text, p_name text, p_native_name text, p_iso639_1 text, p_iso639_3 text, p_locale text, p_text_direction text, p_kind text, p_sort_group integer, p_importance integer, p_is_active boolean) TO authenticated;

comment on function public.fc_reference_save_language(p_id integer, p_code text, p_name text, p_native_name text, p_iso639_1 text, p_iso639_3 text, p_locale text, p_text_direction text, p_kind text, p_sort_group integer, p_importance integer, p_is_active boolean) is '
domain: reference
primary_entity: language
purpose: Add a language (new id from 1000) or edit one (code fixed), audited; ADM-CAT-01, ADM-CAT-04
reads: languages
writes: languages, admin_audit_logs
access: authenticated
sync_impact: languages
';
