-- P5 5a-2: the gates of the reference routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_reference_list_catalogue, fc_reference_save_gender, fc_reference_save_language, fc_reference_save_part_of_speech, fc_reference_set_language_genders.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
CREATE OR REPLACE FUNCTION public.fc_reference_list_catalogue() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('catalogue.view')) then
    raise exception 'admin or editor role required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'languages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'code', l.code, 'name', l.name, 'native_name', l.native_name, 'iso639_1', l.iso639_1, 'iso639_3', l.iso639_3,
        'locale', l.locale, 'text_direction', l.text_direction, 'kind', l.kind, 'sort_group', l.sort_group, 'importance', l.importance,
        'is_active', l.is_active,
        'gender_ids', coalesce((select jsonb_agg(lg.gender_id order by lg.gender_id) from public.language_genders lg where lg.language_id = l.id), '[]'::jsonb),
        'gender_usage', coalesce((
          select jsonb_object_agg(u.gender_id, u.sides)
          from (
            select csg.gender_id, count(*) as sides
            from public.card_side_genders csg
            join public.card_sides cs on cs.id = csg.card_side_id
            join public.cards c on c.id = cs.card_id
            join public.decks d on d.id = c.deck_id
            where (cs.side = 'first' and d.first_language_id = l.id) or (cs.side = 'second' and d.second_language_id = l.id)
            group by csg.gender_id
          ) u
        ), '{}'::jsonb),
        'usage',
          (select count(*) from public.decks d where d.first_language_id = l.id or d.second_language_id = l.id)
          + (select count(*) from public.curated_decks cd where cd.first_language_id = l.id or cd.second_language_id = l.id)
          + (select count(*) from public.user_profiles up where up.native_language_id = l.id)
          + (select count(*) from public.stories s where s.text_language_id = l.id)
          + (select count(*) from public.story_translation_languages stl where stl.language_id = l.id)
      ) order by l.id)
      from public.languages l
    ), '[]'::jsonb),
    'parts_of_speech', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'code', p.code, 'abbreviation', p.abbreviation, 'label_vi', p.label_vi, 'label_en', p.label_en, 'is_active', p.is_active,
        'usage',
          (select count(*) from public.cards c where c.part_of_speech_id = p.id)
          + (select count(*) from public.curated_cards cc where cc.part_of_speech_id = p.id)
          + (select count(*) from public.story_glossary_terms sg where sg.part_of_speech_id = p.id)
      ) order by p.id)
      from public.parts_of_speech p
    ), '[]'::jsonb),
    'genders', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'code', g.code, 'abbreviation', g.abbreviation, 'label_vi', g.label_vi, 'label_en', g.label_en, 'is_active', g.is_active,
        'usage', (select count(*) from public.card_side_genders csg where csg.gender_id = g.id)
      ) order by g.id)
      from public.genders g
    ), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_reference_list_catalogue() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_reference_list_catalogue() TO authenticated;

comment on function public.fc_reference_list_catalogue() is '
domain: reference
primary_entity: catalogue
purpose: List the languages (with their genders and how many card sides of the language use each), parts of speech and genders with their state and usage, for the admin catalogue page
reads: languages, language_genders, parts_of_speech, genders, decks, curated_decks, user_profiles, stories, story_translation_languages, cards, curated_cards, story_glossary_terms, card_side_genders
writes: none
access: authenticated
sync_impact: none
';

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

CREATE OR REPLACE FUNCTION public.fc_reference_save_part_of_speech(p_id integer, p_code text, p_abbreviation text, p_label_vi text, p_label_en text, p_is_active boolean) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before public.parts_of_speech;
  v_after public.parts_of_speech;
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
    raise exception 'invalid part_of_speech' using errcode = '22023';
  end if;

  if p_id is null then
    lock table public.parts_of_speech in share row exclusive mode;
    select coalesce(max(t.id), 999) + 1 into v_id from public.parts_of_speech t where t.id >= 1000;
    if v_id > 32767 then
      raise exception 'no part_of_speech id left' using errcode = '22023';
    end if;
    insert into public.parts_of_speech (id, code, abbreviation, label_vi, label_en, is_active)
    values (v_id, p_code, v_after.abbreviation, v_after.label_vi, v_after.label_en, p_is_active)
    returning * into v_after;
    perform public.fc_admin_write_audit('reference.part_of_speech_created', 'part_of_speech', v_id::text, null, to_jsonb(v_after));
    return v_id;
  end if;

  select * into v_before from public.parts_of_speech where id = p_id for no key update;
  if not found or v_before.code <> p_code then
    raise exception 'unknown part_of_speech or changed code' using errcode = '22023';
  end if;
  v_after.id := p_id;
  if to_jsonb(v_after) = to_jsonb(v_before) then
    return p_id;
  end if;
  update public.parts_of_speech
  set abbreviation = v_after.abbreviation, label_vi = v_after.label_vi, label_en = v_after.label_en, is_active = p_is_active
  where id = p_id;
  perform public.fc_admin_write_audit('reference.part_of_speech_updated', 'part_of_speech', p_id::text, to_jsonb(v_before), to_jsonb(v_after));
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_reference_save_part_of_speech(p_id integer, p_code text, p_abbreviation text, p_label_vi text, p_label_en text, p_is_active boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_reference_save_part_of_speech(p_id integer, p_code text, p_abbreviation text, p_label_vi text, p_label_en text, p_is_active boolean) TO authenticated;

comment on function public.fc_reference_save_part_of_speech(p_id integer, p_code text, p_abbreviation text, p_label_vi text, p_label_en text, p_is_active boolean) is '
domain: reference
primary_entity: part_of_speech
purpose: Add a part_of_speech (new id from 1000) or edit its abbreviation, labels and state (code fixed), audited; ADM-CAT-01, ADM-CAT-04, ADM-CAT-05
reads: parts_of_speech
writes: parts_of_speech, admin_audit_logs
access: authenticated
sync_impact: parts_of_speech
';

CREATE OR REPLACE FUNCTION public.fc_reference_set_language_genders(p_language integer, p_genders integer[]) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before integer[];
  v_after integer[];
begin
  if not (select public.fc_accounts_check_permission('catalogue.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_genders is null or array_position(p_genders, null) is not null then
    raise exception 'genders required' using errcode = '22023';
  end if;
  perform 1 from public.languages where id = p_language for no key update;
  if not found then
    raise exception 'unknown language' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct g order by g), '{}') into v_after from unnest(p_genders) as g;
  if exists (select 1 from unnest(v_after) as g where not exists (select 1 from public.genders where id = g)) then
    raise exception 'unknown gender' using errcode = '22023';
  end if;
  select coalesce(array_agg(gender_id::integer order by gender_id), '{}') into v_before from public.language_genders where language_id = p_language;
  if v_before = v_after then
    return;
  end if;
  if exists (
    select 1
    from public.card_side_genders csg
    join public.card_sides cs on cs.id = csg.card_side_id
    join public.cards c on c.id = cs.card_id
    join public.decks d on d.id = c.deck_id
    where csg.gender_id = any (v_before) and not csg.gender_id = any (v_after)
      and ((cs.side = 'first' and d.first_language_id = p_language) or (cs.side = 'second' and d.second_language_id = p_language))
  ) then
    raise exception 'a removed gender is used by a card of this language' using errcode = '23503';
  end if;
  delete from public.language_genders where language_id = p_language and not gender_id = any (v_after);
  insert into public.language_genders (language_id, gender_id) select p_language, g from unnest(v_after) as g on conflict do nothing;
  perform public.fc_admin_write_audit('reference.language_genders_changed', 'language', p_language::text, jsonb_build_object('gender_ids', to_jsonb(v_before)), jsonb_build_object('gender_ids', to_jsonb(v_after)));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_reference_set_language_genders(p_language integer, p_genders integer[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_reference_set_language_genders(p_language integer, p_genders integer[]) TO authenticated;

comment on function public.fc_reference_set_language_genders(p_language integer, p_genders integer[]) is '
domain: reference
primary_entity: language_gender
purpose: Set the genders a language offers; refuses to drop one that a card side of that language uses (ADM-CAT-03), audited
reads: languages, genders, language_genders, card_side_genders, card_sides, cards, decks
writes: language_genders, admin_audit_logs
access: authenticated
sync_impact: language_genders
';
