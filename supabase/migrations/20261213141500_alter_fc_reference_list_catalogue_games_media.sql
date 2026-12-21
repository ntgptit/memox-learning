-- Puts the P3b body of fc_reference_list_catalogue (study games and media rules, ADM-CAT-06, ADM-CAT-07) back behind the P5 permission gate.
-- On a fresh database P3b's 20261212220000 runs before P5's 20261213140900, whose copy of the routine was built from the P3a body, so the
-- games and media rules dropped out of the list. This is the merged routine of supabase/schemas: P3b body, gate catalogue.view (P5).
-- Production applies in another order; re-running this is the same routine either way.
-- Rollback plan: re-run fc_reference_list_catalogue of 20261212220000 (P3b body, old gate check_admin or check_content_editor).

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
    ), '[]'::jsonb),
    'study_games', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sg.id, 'code', sg.code, 'sort_order', sg.sort_order,
        'usage', (select count(*) from public.card_completed_games ccg where ccg.game_id = sg.id)
      ) order by sg.sort_order, sg.id)
      from public.study_games sg
    ), '[]'::jsonb),
    'media_rules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'mime_type', r.mime_type, 'kind', r.kind, 'extension', r.extension, 'max_bytes', r.max_bytes, 'sniff_format', r.sniff_format,
        'usage',
          (select count(*) from public.media_assets a where a.mime_type = r.mime_type)
          + (select count(*) from public.media_uploads u where u.mime_type = r.mime_type)
      ) order by r.kind, r.mime_type)
      from public.media_type_rules r
    ), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_reference_list_catalogue() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_reference_list_catalogue() TO authenticated;

comment on function public.fc_reference_list_catalogue() is '
domain: reference
primary_entity: catalogue
purpose: List the languages (with their genders and how many card sides of the language use each), parts of speech, genders, study games and media type rules with their state and usage, for the admin catalogue page
reads: languages, language_genders, parts_of_speech, genders, decks, curated_decks, user_profiles, stories, story_translation_languages, cards, curated_cards, story_glossary_terms, card_side_genders, study_games, card_completed_games, media_type_rules, media_assets, media_uploads
writes: none
access: authenticated
sync_impact: none
';
