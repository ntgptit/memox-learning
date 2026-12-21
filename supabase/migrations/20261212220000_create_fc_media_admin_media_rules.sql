-- Admin of the media type rules (P3b, ADM-CAT-06): add a type with a checked content format matching its kind, change a size limit, delete an unused type; and the catalogue list now returns the study games (read only, ADM-CAT-07) and the media rules with their usage.
-- The delete takes the rule row FOR UPDATE: a concurrent upload or asset insert takes FOR KEY SHARE through its foreign key and waits, then fails on the deleted key, so no file keeps a deleted type.
-- A MIME type must be one its checked format really is, and its top-level type must be its kind (document = application/pdf): the type is what the browser obeys when it opens the file, so text/html or image/svg+xml with a PNG signature would run as a page.
-- The extension must be one its checked format is saved under (a separate check, so a refused row names which rule it broke): the public file is <id>.<extension>, so a PNG saved as .html, .js or .exe would open as that program once downloaded or match a CDN rule by extension.
-- Rollback plan: drop function public.fc_media_save_media_rule(text, text, text, bigint, text), public.fc_media_delete_media_rule(text); alter table public.media_type_rules drop constraint media_type_rules_extension_matches_format, drop constraint media_type_rules_mime_matches_format; re-run the fc_reference_list_catalogue of 20261212212100.

ALTER TABLE public.media_type_rules ADD CONSTRAINT media_type_rules_mime_matches_format CHECK (
  CASE sniff_format
    WHEN 'png' THEN mime_type = 'image/png'
    WHEN 'jpeg' THEN mime_type = 'image/jpeg'
    WHEN 'webp' THEN mime_type = 'image/webp'
    WHEN 'mp3' THEN mime_type IN ('audio/mpeg', 'audio/mp3')
    WHEN 'wav' THEN mime_type IN ('audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave')
    WHEN 'ogg' THEN mime_type = 'audio/ogg'
    WHEN 'mp4' THEN mime_type IN ('audio/mp4', 'audio/x-m4a', 'video/mp4')
    WHEN 'webm' THEN mime_type IN ('audio/webm', 'video/webm')
    WHEN 'pdf' THEN mime_type = 'application/pdf'
    ELSE false
  END
  AND kind = CASE split_part(mime_type, '/', 1) WHEN 'application' THEN 'document' ELSE split_part(mime_type, '/', 1) END
);

ALTER TABLE public.media_type_rules ADD CONSTRAINT media_type_rules_extension_matches_format CHECK (
  CASE sniff_format
    WHEN 'png' THEN extension = 'png'
    WHEN 'jpeg' THEN extension IN ('jpg', 'jpeg')
    WHEN 'webp' THEN extension = 'webp'
    WHEN 'mp3' THEN extension = 'mp3'
    WHEN 'wav' THEN extension = 'wav'
    WHEN 'ogg' THEN extension IN ('ogg', 'oga')
    WHEN 'mp4' THEN extension IN ('mp4', 'm4a')
    WHEN 'webm' THEN extension IN ('webm', 'weba')
    WHEN 'pdf' THEN extension = 'pdf'
    ELSE false
  END
);

CREATE OR REPLACE FUNCTION public.fc_reference_list_catalogue() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not ((select public.fc_accounts_check_admin()) or (select public.fc_accounts_check_content_editor())) then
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

CREATE OR REPLACE FUNCTION public.fc_media_save_media_rule(p_mime text, p_kind text, p_extension text, p_max_bytes bigint, p_sniff_format text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before public.media_type_rules;
begin
  if not (select public.fc_accounts_check_admin()) then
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
  if not (select public.fc_accounts_check_admin()) then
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

