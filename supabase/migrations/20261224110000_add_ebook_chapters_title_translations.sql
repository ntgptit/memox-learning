-- The table of contents shows a chapter title in the explanation language of the reader (WBS-EBK-LANG-TITLE-02).
-- title stays the printed title. title_translations holds {"<language code>": "<title>"}, written when a revision is published from the
-- translation key chapter:title. A chapter without that key keeps '{}' and shows the printed title.
ALTER TABLE public.ebook_chapters ADD COLUMN title_translations jsonb DEFAULT '{}'::jsonb NOT NULL
  CONSTRAINT ebook_chapters_title_translations_check CHECK (jsonb_typeof(title_translations) = 'object');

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
  v_title_translations jsonb;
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

  select coalesce(jsonb_object_agg(l.code, btrim(e.value ->> 'chapter:title')), '{}'::jsonb) into v_title_translations
  from jsonb_each(v_draft.draft_translations_json) as e
  join public.languages l on e.key in (l.code, l.id::text)
  where btrim(coalesce(e.value ->> 'chapter:title', '')) <> '';

  update public.ebook_chapters
  set published_revision_id = v_revision_id,
      title_translations = v_title_translations,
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
purpose: Atomically publish an immutable chapter revision and its translations after checking every media asset the document references is listed (ids compared case-insensitively) and published, upsert declared audio track slots (a key claimed by two chapters becomes shared) while preserving existing attachments, copy the translated chapter title (key chapter:title) of every language to the chapter, and swap published_revision_id; refuses a translation exercise whose source language is not a published translation language of the ebook or whose source passage is empty
reads: ebook_chapters, ebook_chapter_drafts, ebooks, media_assets, ebook_chapter_revisions, languages, ebook_translation_languages
writes: ebook_chapter_revisions, ebook_chapter_translation_revisions, ebook_audio_tracks, ebook_chapters
access: authenticated (content editor)
sync_impact: global_ebook_catalogue, ebook_content
';
