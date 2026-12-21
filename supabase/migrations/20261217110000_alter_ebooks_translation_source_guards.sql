-- Book 3 (VOL3-02) translation exercises: the source passage lives in the translation rows of its source language, and
-- learners only receive translations of languages the ebook publishes. These guards keep that true on the server:
-- * private.fc_ebooks_validate_translation_sources (new): refuses (23514) a document whose translationSource.languageCode is
--   not a published translation language of the ebook (hint translation_source_language, language rows locked FOR SHARE),
--   and, when draft translations are given, an empty or whitespace-only source passage (hint translation_source_missing);
--   custom blocks are not read.
-- * fc_ebooks_publish_chapter_revision: calls it on the draft document and draft translations.
-- * fc_ebooks_upsert_chapter: calls it on the published revision before setting a chapter to published (also on restore).
-- * fc_ebooks_set_translation_language: locks the language row, then refuses draft or archived while a published, not deleted
--   chapter's published revision uses that language as a translation source.
-- Same signatures and grants; comments updated.
-- Rollback plan: drop private.fc_ebooks_validate_translation_sources after restoring fc_ebooks_publish_chapter_revision from
-- 20261217100000_alter_fc_ebooks_publish_chapter_revision_asset_ids.sql and fc_ebooks_upsert_chapter and
-- fc_ebooks_set_translation_language from 20261216090000_create_ebook_tables_and_routines.sql (check later migrations first).

CREATE OR REPLACE FUNCTION private.fc_ebooks_validate_translation_sources(
  p_ebook_id uuid,
  p_document jsonb,
  p_translations jsonb
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_code text;
  v_language_id smallint;
  v_source record;
  v_key text;
  v_blank constant text := '^[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]*$';
begin
  for v_code in
    select distinct src.value #>> '{}'
    from jsonb_path_query(coalesce(p_document, '{}'::jsonb), 'lax $.pages[*].blocks[*] ? (@.kind != "custom").**.translationSource.languageCode') as src(value)
    where jsonb_typeof(src.value) = 'string'
    order by 1
  loop
    select tl.language_id into v_language_id
    from public.ebook_translation_languages tl
    join public.languages l on l.id = tl.language_id
    where tl.ebook_id = p_ebook_id
      and l.code = v_code
      and tl.status = 'published'
    for share of tl;
    if v_language_id is null then
      raise exception 'translation source language % is not a published translation language of the ebook', v_code
        using errcode = '23514', hint = 'translation_source_language';
    end if;
  end loop;

  if p_translations is null then
    return;
  end if;

  for v_source in
    select distinct
      blk.value ->> 'blockId' as block_id,
      itm.value ->> 'itemId' as item_id,
      itm.value #>> '{translationSource,languageCode}' as language_code
    from jsonb_path_query(coalesce(p_document, '{}'::jsonb), 'lax $.pages[*].blocks[*] ? (@.kind != "custom")') as blk(value)
    cross join lateral jsonb_path_query(blk.value, 'lax $.payload.items[*] ? (exists (@.translationSource.languageCode))') as itm(value)
  loop
    v_key := 'translationSource:' || coalesce(v_source.block_id, '') || ':' || coalesce(v_source.item_id, '');
    select l.id into v_language_id from public.languages l where l.code = v_source.language_code;
    if coalesce(p_translations -> v_source.language_code ->> v_key, '') ~ v_blank
      and coalesce(p_translations -> v_language_id::text ->> v_key, '') ~ v_blank then
      raise exception 'translation source % has no passage in %', v_key, v_source.language_code
        using errcode = '23514', hint = 'translation_source_missing';
    end if;
  end loop;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_validate_translation_sources(p_ebook_id uuid, p_document jsonb, p_translations jsonb) FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_validate_translation_sources(p_ebook_id uuid, p_document jsonb, p_translations jsonb) is '
domain: ebooks
primary_entity: ebook_translation_language
purpose: Refuse (23514) a chapter document whose translation exercises name a source language that is not a published translation language of the ebook (locking those language rows FOR SHARE), and, when translations are given, one whose source passage is empty or only whitespace (as JavaScript trim sees it) in that language (keyed by language code or id); custom blocks are not read
reads: ebook_translation_languages, languages
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_publish_chapter_revision(
  p_chapter_id uuid,
  p_expected_published_revision_id uuid,
  p_candidate_hash text,
  p_idempotency_key text,
  p_audio_tracks jsonb DEFAULT '[]'::jsonb
) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_actor uuid := (select auth.uid());
  v_candidate_hash text := btrim(coalesce(p_candidate_hash, ''));
  v_idempotency_key text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_audio_tracks jsonb := coalesce(p_audio_tracks, '[]'::jsonb);
  v_chapter public.ebook_chapters;
  v_draft public.ebook_chapter_drafts;
  v_ebook public.ebooks;
  v_existing_rev_id uuid;
  v_existing_rev_chapter_id uuid;
  v_next_rev_num integer;
  v_revision_id uuid;
  v_lang_key text;
  v_lang_val jsonb;
  v_lang_id smallint;
  v_track jsonb;
  v_track_key text;
  v_track_label text;
  v_size_bytes integer;
  v_distinct_media_ids uuid[];
  v_published_media_count integer;
  v_unlisted_media_count integer;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_chapter_id is null then
    raise exception 'chapter_id is required' using errcode = '22023';
  end if;
  if v_candidate_hash = '' then
    raise exception 'candidate_hash is required' using errcode = '22023';
  end if;
  if jsonb_typeof(v_audio_tracks) <> 'array' then
    raise exception 'audio_tracks must be a JSON array' using errcode = '22023';
  end if;

  select * into v_chapter
  from public.ebook_chapters c
  where c.id = p_chapter_id and c.deleted_at is null
  for update;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;

  if v_idempotency_key is not null then
    select r.id, r.chapter_id into v_existing_rev_id, v_existing_rev_chapter_id
    from public.ebook_chapter_revisions r
    where r.idempotency_key = v_idempotency_key;
    if found then
      if v_existing_rev_chapter_id = p_chapter_id then
        return v_existing_rev_id;
      end if;
      raise exception 'idempotency_key already used by another chapter' using errcode = '23505';
    end if;
  end if;

  select * into v_draft
  from public.ebook_chapter_drafts d
  where d.chapter_id = p_chapter_id
  for update;
  if not found then
    raise exception 'chapter draft not found' using errcode = '22023';
  end if;

  if v_draft.candidate_hash is distinct from v_candidate_hash then
    raise exception 'draft candidate_hash mismatch' using errcode = '40001';
  end if;
  if v_chapter.published_revision_id is distinct from p_expected_published_revision_id then
    raise exception 'published_revision_id conflict' using errcode = '40001';
  end if;

  select * into v_ebook from public.ebooks b where b.id = v_chapter.ebook_id;
  if not found then
    raise exception 'unknown parent ebook' using errcode = '23503';
  end if;

  if array_position(coalesce(v_draft.media_asset_ids, '{}'::uuid[]), null) is not null then
    raise exception 'all media assets in a published revision must be published system assets' using errcode = '23514';
  end if;
  v_distinct_media_ids := array(
    select distinct m from unnest(coalesce(v_draft.media_asset_ids, '{}'::uuid[])) as m order by m
  );
  select count(*) into v_unlisted_media_count
  from (
    select distinct ref.value #>> '{}' as asset_id
    from jsonb_path_query(v_draft.document_json, 'lax $.pages[*].blocks[*] ? (@.kind != "custom")') as blk(value)
    cross join lateral jsonb_path_query(blk.value, 'lax $.**.assetId') as ref(value)
    where jsonb_typeof(ref.value) = 'string'
    union
    select distinct ref.value #>> '{}'
    from jsonb_path_query(v_draft.document_json, 'lax $.pages[*].blocks[*] ? (@.kind != "custom")') as blk(value)
    cross join lateral jsonb_path_query(blk.value, 'lax $.**.avatarAssetId') as ref(value)
    where jsonb_typeof(ref.value) = 'string'
    union
    select distinct ref.value #>> '{}'
    from jsonb_path_query(v_draft.document_json, 'lax $.pages[*].blocks[*] ? (@.kind != "custom")') as blk(value)
    cross join lateral jsonb_path_query(blk.value, 'lax $.**.modelAssetId') as ref(value)
    where jsonb_typeof(ref.value) = 'string'
    union
    select distinct ref.value #>> '{}'
    from jsonb_path_query(v_draft.document_json, 'lax $.pages[*].blocks[*] ? (@.kind != "custom")') as blk(value)
    cross join lateral jsonb_path_query(blk.value, 'lax $.**.assetIds[*]') as ref(value)
    where jsonb_typeof(ref.value) = 'string'
  ) as referenced
  where referenced.asset_id <> ''
    and not (lower(referenced.asset_id) = any (array(select lower(m::text) from unnest(v_distinct_media_ids) as m)));
  if v_unlisted_media_count > 0 then
    raise exception 'every media asset referenced by the document must be listed in media_asset_ids' using errcode = '23514';
  end if;
  if cardinality(v_distinct_media_ids) > 0 then
    perform ma.id
    from public.media_assets ma
    where ma.id = any (v_distinct_media_ids)
    order by ma.id
    for share;

    select count(*) into v_published_media_count
    from public.media_assets ma
    where ma.id = any (v_distinct_media_ids)
      and ma.status = 'published'
      and ma.owner_user_id is null
      and ma.owner_org_id is null
      and ma.purpose is null;

    if v_published_media_count <> cardinality(v_distinct_media_ids) then
      raise exception 'all media assets in a published revision must be published system assets' using errcode = '23514';
    end if;
  end if;

  perform private.fc_ebooks_validate_translation_sources(v_chapter.ebook_id, v_draft.document_json, v_draft.draft_translations_json);

  select coalesce(max(r.revision_number), 0) + 1 into v_next_rev_num
  from public.ebook_chapter_revisions r
  where r.chapter_id = p_chapter_id;

  insert into public.ebook_chapter_revisions (
    chapter_id, ebook_id, revision_number, template_key, schema_version,
    min_template_version, document_json, media_asset_ids, content_hash,
    idempotency_key, published_by, published_at
  ) values (
    p_chapter_id, v_chapter.ebook_id, v_next_rev_num, v_ebook.template_key, v_draft.schema_version,
    v_draft.min_template_version, v_draft.document_json, v_draft.media_asset_ids, v_draft.candidate_hash,
    v_idempotency_key, v_actor, now()
  )
  returning id into v_revision_id;

  for v_lang_key, v_lang_val in
    select e.key, e.value from jsonb_each(v_draft.draft_translations_json) as e
  loop
    v_lang_id := null;
    if v_lang_key ~ '^[0-9]+$' then
      select l.id into v_lang_id from public.languages l where l.id = v_lang_key::smallint;
    else
      select l.id into v_lang_id from public.languages l where l.code = v_lang_key;
    end if;
    if v_lang_id is null then
      raise exception 'unknown translation language %', v_lang_key using errcode = '23503';
    end if;
    insert into public.ebook_chapter_translation_revisions (
      revision_id, chapter_id, ebook_id, language_id, translations_json, published_at
    ) values (
      v_revision_id, p_chapter_id, v_chapter.ebook_id, v_lang_id, v_lang_val, now()
    );
  end loop;

  for v_track in select value from jsonb_array_elements(v_audio_tracks) loop
    v_track_key := btrim(coalesce(v_track ->> 'track_key', v_track ->> 'trackKey', ''));
    if char_length(v_track_key) not between 1 and 120 then
      raise exception 'audio track entry requires track_key (1..120 chars)' using errcode = '22023';
    end if;
    v_track_label := btrim(coalesce(v_track ->> 'label', ''));
    insert into public.ebook_audio_tracks (
      id, ebook_id, chapter_id, track_key, label, status, updated_by
    ) values (
      v_chapter.ebook_id::text || ':' || v_track_key,
      v_chapter.ebook_id,
      p_chapter_id,
      v_track_key,
      v_track_label,
      'pending',
      v_actor
    )
    on conflict (ebook_id, track_key) do update
      set chapter_id = case
            when public.ebook_audio_tracks.chapter_id = excluded.chapter_id then public.ebook_audio_tracks.chapter_id
            else null
          end,
          label = case when excluded.label <> '' then excluded.label else public.ebook_audio_tracks.label end,
          updated_by = excluded.updated_by;
  end loop;

  v_size_bytes := octet_length(v_draft.document_json::text) + octet_length(v_draft.draft_translations_json::text);

  update public.ebook_chapters
  set published_revision_id = v_revision_id,
      status = 'published',
      estimated_size_bytes = v_size_bytes,
      published_at = coalesce(published_at, now())
  where id = p_chapter_id;

  return v_revision_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_publish_chapter_revision(p_chapter_id uuid, p_expected_published_revision_id uuid, p_candidate_hash text, p_idempotency_key text, p_audio_tracks jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_publish_chapter_revision(p_chapter_id uuid, p_expected_published_revision_id uuid, p_candidate_hash text, p_idempotency_key text, p_audio_tracks jsonb) TO authenticated;

comment on function public.fc_ebooks_publish_chapter_revision(p_chapter_id uuid, p_expected_published_revision_id uuid, p_candidate_hash text, p_idempotency_key text, p_audio_tracks jsonb) is '
domain: ebooks
primary_entity: ebook_chapter_revision
purpose: Atomically publish an immutable chapter revision and its translations after checking every media asset the document references is listed (ids compared case-insensitively) and published, upsert declared audio track slots (a key claimed by two chapters becomes shared) while preserving existing attachments, and swap published_revision_id; refuses a translation exercise whose source language is not a published translation language of the ebook or whose source passage is empty
reads: ebook_chapters, ebook_chapter_drafts, ebooks, media_assets, ebook_chapter_revisions, languages, ebook_translation_languages
writes: ebook_chapter_revisions, ebook_chapter_translation_revisions, ebook_audio_tracks, ebook_chapters
access: authenticated (content editor)
sync_impact: global_ebook_catalogue, ebook_content
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_chapter(
  p_id uuid,
  p_ebook_id uuid,
  p_chapter_number integer,
  p_title text,
  p_page_label_range text,
  p_status text
) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_title text := btrim(coalesce(p_title, ''));
  v_page_label_range text := btrim(coalesce(p_page_label_range, ''));
  v_status text := coalesce(p_status, 'draft');
  v_existing_ebook_id uuid;
  v_existing_revision_id uuid;
  v_rev_media_ids uuid[];
  v_rev_document jsonb;
  v_distinct_media_ids uuid[];
  v_published_media_count integer;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null then
    raise exception 'ebook_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebooks b where b.id = p_ebook_id and b.deleted_at is null) then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if p_chapter_number is null or p_chapter_number < 0 then
    raise exception 'chapter_number must be non-negative' using errcode = '22023';
  end if;
  if char_length(v_title) not between 1 and 200 then
    raise exception 'chapter title must be 1 to 200 characters' using errcode = '22023';
  end if;
  if v_status not in ('draft', 'published', 'archived') then
    raise exception 'unknown status %', v_status using errcode = '22023';
  end if;
  if p_id is not null then
    select c.ebook_id, c.published_revision_id into v_existing_ebook_id, v_existing_revision_id
    from public.ebook_chapters c
    where c.id = p_id
    for update;
    if found and v_existing_ebook_id <> p_ebook_id then
      raise exception 'cannot move an existing chapter to another ebook' using errcode = '22023';
    end if;
  end if;
  if v_status = 'published' then
    if v_existing_revision_id is null then
      raise exception 'publish a chapter revision before setting status to published' using errcode = '23514';
    end if;
    select r.media_asset_ids, r.document_json into v_rev_media_ids, v_rev_document
    from public.ebook_chapter_revisions r
    where r.id = v_existing_revision_id;
    perform private.fc_ebooks_validate_translation_sources(p_ebook_id, v_rev_document, null);
    if array_position(coalesce(v_rev_media_ids, '{}'::uuid[]), null) is not null then
      raise exception 'all media assets in a published revision must be published system assets' using errcode = '23514';
    end if;
    v_distinct_media_ids := array(
      select distinct m from unnest(coalesce(v_rev_media_ids, '{}'::uuid[])) as m order by m
    );
    if cardinality(v_distinct_media_ids) > 0 then
      perform ma.id
      from public.media_assets ma
      where ma.id = any (v_distinct_media_ids)
      order by ma.id
      for share;

      select count(*) into v_published_media_count
      from public.media_assets ma
      where ma.id = any (v_distinct_media_ids)
        and ma.status = 'published'
        and ma.owner_user_id is null
        and ma.owner_org_id is null
        and ma.purpose is null;

      if v_published_media_count <> cardinality(v_distinct_media_ids) then
        raise exception 'all media assets in a published revision must be published system assets' using errcode = '23514';
      end if;
    end if;
  end if;

  insert into public.ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, status)
  values (v_id, p_ebook_id, p_chapter_number, v_title, v_page_label_range, v_status)
  on conflict (id) do update
    set chapter_number = excluded.chapter_number,
        title = excluded.title,
        page_label_range = excluded.page_label_range,
        status = excluded.status,
        published_at = case
          when excluded.status = 'published' then coalesce(public.ebook_chapters.published_at, now())
          else public.ebook_chapters.published_at
        end,
        deleted_at = null
  returning id into v_id;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_chapter(p_id uuid, p_ebook_id uuid, p_chapter_number integer, p_title text, p_page_label_range text, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_chapter(p_id uuid, p_ebook_id uuid, p_chapter_number integer, p_title text, p_page_label_range text, p_status text) TO authenticated;

comment on function public.fc_ebooks_upsert_chapter(p_id uuid, p_ebook_id uuid, p_chapter_number integer, p_title text, p_page_label_range text, p_status text) is '
domain: ebooks
primary_entity: ebook_chapter
purpose: Create or update an ebook chapter metadata row; forbids reparenting and, before (re-)publishing, re-verifies published revision media under FOR SHARE lock and that every translation source language of the revision is a published translation language of the ebook
reads: ebooks, ebook_chapters, ebook_chapter_revisions, media_assets, ebook_translation_languages, languages
writes: ebook_chapters
access: authenticated (content editor)
sync_impact: global_ebook_catalogue
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_set_translation_language(
  p_ebook_id uuid,
  p_language_id smallint,
  p_status text,
  p_position integer
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_status text := coalesce(p_status, 'draft');
  v_position integer := coalesce(p_position, 0);
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null or p_language_id is null then
    raise exception 'ebook_id and language_id are required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebooks b where b.id = p_ebook_id and b.deleted_at is null) then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if not exists (select 1 from public.languages l where l.id = p_language_id) then
    raise exception 'unknown language_id' using errcode = '23503';
  end if;
  if v_status not in ('draft', 'published', 'archived') then
    raise exception 'unknown status %', v_status using errcode = '22023';
  end if;
  if v_position < 0 then
    raise exception 'position must be non-negative' using errcode = '22023';
  end if;
  perform 1
  from public.ebook_translation_languages tl
  where tl.ebook_id = p_ebook_id and tl.language_id = p_language_id
  for update;
  if v_status <> 'published' and exists (
    select 1
    from public.ebook_chapters c
    join public.ebook_chapter_revisions r on r.id = c.published_revision_id
    join public.languages l on l.id = p_language_id
    where c.ebook_id = p_ebook_id
      and c.deleted_at is null
      and c.status = 'published'
      and jsonb_path_exists(
        r.document_json,
        'lax $.pages[*].blocks[*] ? (@.kind != "custom").**.translationSource ? (@.languageCode == $code)',
        jsonb_build_object('code', l.code)
      )
  ) then
    raise exception 'language % is the source language of a published translation exercise', p_language_id
      using errcode = '23514', hint = 'translation_source_language';
  end if;

  insert into public.ebook_translation_languages (ebook_id, language_id, status, position)
  values (p_ebook_id, p_language_id, v_status, v_position)
  on conflict (ebook_id, language_id) do update
    set status = excluded.status,
        position = excluded.position;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_set_translation_language(p_ebook_id uuid, p_language_id smallint, p_status text, p_position integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_set_translation_language(p_ebook_id uuid, p_language_id smallint, p_status text, p_position integer) TO authenticated;

comment on function public.fc_ebooks_set_translation_language(p_ebook_id uuid, p_language_id smallint, p_status text, p_position integer) is '
domain: ebooks
primary_entity: ebook_translation_language
purpose: Upsert a translation language and its publish status and ordering for an ebook; locks the language row, then refuses to take a language out of published while a published, not deleted chapter of the book has a published revision that uses it as the source language of a translation exercise (fc_ebooks_upsert_chapter re-checks before a chapter is published again)
reads: ebooks, languages, ebook_chapters, ebook_chapter_revisions
writes: ebook_translation_languages
access: authenticated (content editor)
sync_impact: global_ebook_catalogue
';
