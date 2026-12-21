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
