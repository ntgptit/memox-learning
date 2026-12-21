CREATE OR REPLACE FUNCTION public.fc_reference_save_gender(p_id integer, p_code text, p_abbreviation text, p_label_vi text, p_label_en text, p_is_active boolean) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before public.genders;
  v_after public.genders;
  v_id integer;
begin
  if not (select public.fc_accounts_check_permission('catalogue.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  v_after.code := p_code;
  v_after.abbreviation := btrim(coalesce(p_abbreviation, ''));
  v_after.label_vi := btrim(coalesce(p_label_vi, ''));
  v_after.label_en := btrim(coalesce(p_label_en, ''));
  v_after.is_active := p_is_active;
  if p_code is null or p_code !~ '^[a-z][a-z0-9_]{1,31}$'
     or char_length(v_after.abbreviation) not between 1 and 12
     or char_length(v_after.label_vi) not between 1 and 60
     or char_length(v_after.label_en) not between 1 and 60
     or p_is_active is null then
    raise exception 'invalid gender' using errcode = '22023';
  end if;

  if p_id is null then
    lock table public.genders in share row exclusive mode;
    select coalesce(max(t.id), 999) + 1 into v_id from public.genders t where t.id >= 1000;
    if v_id > 32767 then
      raise exception 'no gender id left' using errcode = '22023';
    end if;
    insert into public.genders (id, code, abbreviation, label_vi, label_en, is_active)
    values (v_id, p_code, v_after.abbreviation, v_after.label_vi, v_after.label_en, p_is_active)
    returning * into v_after;
    perform public.fc_admin_write_audit('reference.gender_created', 'gender', v_id::text, null, to_jsonb(v_after));
    return v_id;
  end if;

  select * into v_before from public.genders where id = p_id for no key update;
  if not found or v_before.code <> p_code then
    raise exception 'unknown gender or changed code' using errcode = '22023';
  end if;
  v_after.id := p_id;
  if to_jsonb(v_after) = to_jsonb(v_before) then
    return p_id;
  end if;
  update public.genders
  set abbreviation = v_after.abbreviation, label_vi = v_after.label_vi, label_en = v_after.label_en, is_active = p_is_active
  where id = p_id;
  perform public.fc_admin_write_audit('reference.gender_updated', 'gender', p_id::text, to_jsonb(v_before), to_jsonb(v_after));
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_reference_save_gender(p_id integer, p_code text, p_abbreviation text, p_label_vi text, p_label_en text, p_is_active boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_reference_save_gender(p_id integer, p_code text, p_abbreviation text, p_label_vi text, p_label_en text, p_is_active boolean) TO authenticated;

comment on function public.fc_reference_save_gender(p_id integer, p_code text, p_abbreviation text, p_label_vi text, p_label_en text, p_is_active boolean) is '
domain: reference
primary_entity: gender
purpose: Add a gender (new id from 1000) or edit its abbreviation, labels and state (code fixed), audited; ADM-CAT-01, ADM-CAT-04, ADM-CAT-05
reads: genders
writes: genders, admin_audit_logs
access: authenticated
sync_impact: genders
';
