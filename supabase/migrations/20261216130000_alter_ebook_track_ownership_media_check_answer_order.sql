-- Ebook freeze v1: shared audio track keys, media reference check, answer events recorded once with a status, deck link visibility per ebook and language, RPC-only answer writes.
-- Rollback plan, in this order:
--   1. Redeploy the previous powersync/sync-config.yaml (deck links filtered by ebooks and ebook_translation_languages, answers without client_event_id)
--      and a web build that calls fc_ebooks_upsert_answer, before any column below is dropped.
--   2. drop function public.fc_ebooks_record_answer_event(...); fc_ebooks_upsert_answer keeps its text contract, so re-create it and
--      fc_ebooks_publish_chapter_revision and fc_ebooks_upsert_audio_track_slot from 20261216090000_create_ebook_tables_and_routines.sql,
--      then drop function private.fc_ebooks_write_answer_event(...).
--   3. drop table public.user_ebook_answer_events; alter table public.user_ebook_answers drop column client_event_id.
--   4. drop trigger trg_ebook_deck_links__before_write_visibility, trg_ebooks__after_update_deck_link_visibility and
--      trg_ebook_translation_languages__after_write_deck_link_visibility; drop the three private deck link functions;
--      alter table public.ebook_deck_links drop column is_visible.
--   5. grant insert, update on public.user_ebook_answers to authenticated and re-create policies user_ebook_answers__insert__owner
--      (for insert with check user_id = auth.uid() and fc_ebooks_check_answer_writable(ebook_id, chapter_id, revision_id)) and
--      user_ebook_answers__update__owner (using user_id = auth.uid(), with the same check) as in 20261216090000.

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_audio_track_slot(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_track_key text,
  p_label text
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_track_key text := btrim(coalesce(p_track_key, ''));
  v_label text := btrim(coalesce(p_label, ''));
  v_id text;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null then
    raise exception 'ebook_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebooks b where b.id = p_ebook_id and b.deleted_at is null) then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if p_chapter_id is not null and not exists (
    select 1 from public.ebook_chapters c where c.id = p_chapter_id and c.ebook_id = p_ebook_id and c.deleted_at is null
  ) then
    raise exception 'chapter does not belong to ebook' using errcode = '23503';
  end if;
  if char_length(v_track_key) not between 1 and 120 then
    raise exception 'track_key must be 1 to 120 characters' using errcode = '22023';
  end if;

  v_id := p_ebook_id::text || ':' || v_track_key;

  insert into public.ebook_audio_tracks (id, ebook_id, chapter_id, track_key, label, status, updated_by)
  values (v_id, p_ebook_id, p_chapter_id, v_track_key, v_label, 'pending', (select auth.uid()))
  on conflict (ebook_id, track_key) do update
    set chapter_id = case
          when excluded.chapter_id is null then public.ebook_audio_tracks.chapter_id
          when public.ebook_audio_tracks.chapter_id = excluded.chapter_id then public.ebook_audio_tracks.chapter_id
          else null
        end,
        label = excluded.label,
        updated_by = excluded.updated_by;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_audio_track_slot(p_ebook_id uuid, p_chapter_id uuid, p_track_key text, p_label text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_audio_track_slot(p_ebook_id uuid, p_chapter_id uuid, p_track_key text, p_label text) TO authenticated;

comment on function public.fc_ebooks_upsert_audio_track_slot(p_ebook_id uuid, p_chapter_id uuid, p_track_key text, p_label text) is '
domain: ebooks
primary_entity: ebook_audio_track
purpose: Declare or update an audio track slot for an ebook while preserving any already attached media asset; a track key declared by a second chapter becomes shared (chapter_id null) instead of moving to that chapter
reads: ebooks, ebook_chapters
writes: ebook_audio_tracks
access: authenticated (content editor)
sync_impact: ebook_content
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
purpose: Atomically publish an immutable chapter revision and its translations after checking every media asset the document references is listed (ids compared case-insensitively) and published, upsert declared audio track slots (a key claimed by two chapters becomes shared) while preserving existing attachments, and swap published_revision_id
reads: ebook_chapters, ebook_chapter_drafts, ebooks, media_assets, ebook_chapter_revisions, languages
writes: ebook_chapter_revisions, ebook_chapter_translation_revisions, ebook_audio_tracks, ebook_chapters
access: authenticated (content editor)
sync_impact: global_ebook_catalogue, ebook_content
';

ALTER TABLE public.user_ebook_answers ADD COLUMN client_event_id text DEFAULT ''::text NOT NULL;

CREATE TABLE public.user_ebook_answer_events (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    answer_id text NOT NULL,
    client_event_id text NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_ebook_answer_events_pkey PRIMARY KEY (user_id, answer_id, client_event_id)
);

ALTER TABLE public.user_ebook_answer_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.user_ebook_answer_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.fc_ebooks_write_answer_event(
  p_user_id uuid,
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_revision_id uuid,
  p_exercise_version integer,
  p_block_id text,
  p_item_id text,
  p_answer_json jsonb,
  p_is_checked boolean,
  p_is_correct boolean,
  p_client_event_at timestamp with time zone,
  p_deleted_at timestamp with time zone,
  p_client_event_id text
) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_block_id text := btrim(coalesce(p_block_id, ''));
  v_item_id text := btrim(coalesce(p_item_id, ''));
  v_event_id text := coalesce(p_client_event_id, '');
  v_event_at timestamptz := date_trunc('milliseconds', least(coalesce(p_client_event_at, now()), now()));
  v_deleted_at timestamptz := case when p_deleted_at is not null then v_event_at else null end;
  v_id text;
  v_written integer;
begin
  if p_user_id is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if p_ebook_id is null or p_chapter_id is null or p_revision_id is null then
    raise exception 'ebook_id, chapter_id and revision_id are required' using errcode = '22023';
  end if;
  if p_exercise_version is null or p_exercise_version < 1 then
    raise exception 'exercise_version must be at least 1' using errcode = '22023';
  end if;
  if v_block_id = '' or v_item_id = '' then
    raise exception 'block_id and item_id are required' using errcode = '22023';
  end if;
  if position(':' in v_block_id) > 0 or position(':' in v_item_id) > 0 then
    raise exception 'block_id and item_id must not contain colons' using errcode = '22023';
  end if;
  if p_answer_json is null then
    raise exception 'answer_json is required' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.ebook_chapter_revisions r
    where r.id = p_revision_id and r.chapter_id = p_chapter_id and r.ebook_id = p_ebook_id
  ) then
    raise exception 'revision does not belong to chapter and ebook' using errcode = '23503';
  end if;
  if not public.fc_ebooks_check_answer_writable(p_ebook_id, p_chapter_id, p_revision_id) then
    raise exception 'ebook chapter revision is not accessible' using errcode = '42501';
  end if;

  v_id := p_user_id::text || ':' || p_chapter_id::text || ':' || v_block_id || ':' || v_item_id || ':' || p_exercise_version::text;

  if v_event_id <> '' then
    insert into public.user_ebook_answer_events (user_id, answer_id, client_event_id)
    values (p_user_id, v_id, v_event_id)
    on conflict do nothing;
    get diagnostics v_written = row_count;
    if v_written = 0 then
      return jsonb_build_object('id', v_id, 'status', 'duplicate');
    end if;
  end if;

  insert into public.user_ebook_answers (
    id, user_id, ebook_id, chapter_id, revision_id, exercise_version,
    block_id, item_id, answer_json, is_checked, is_correct, client_event_at, deleted_at, client_event_id
  ) values (
    v_id, p_user_id, p_ebook_id, p_chapter_id, p_revision_id, p_exercise_version,
    v_block_id, v_item_id, p_answer_json, coalesce(p_is_checked, false), p_is_correct, v_event_at, v_deleted_at, v_event_id
  )
  on conflict (user_id, chapter_id, block_id, item_id, exercise_version) do update
    set revision_id = case
          when excluded.deleted_at is not null then public.user_ebook_answers.revision_id
          else excluded.revision_id
        end,
        answer_json = case
          when excluded.deleted_at is not null then public.user_ebook_answers.answer_json
          else excluded.answer_json
        end,
        is_checked = excluded.is_checked,
        is_correct = excluded.is_correct,
        client_event_at = excluded.client_event_at,
        deleted_at = excluded.deleted_at,
        client_event_id = excluded.client_event_id
    where (excluded.client_event_at, excluded.deleted_at is not null, excluded.revision_id, excluded.client_event_id)
        > (
          date_trunc('milliseconds', public.user_ebook_answers.client_event_at),
          public.user_ebook_answers.deleted_at is not null,
          public.user_ebook_answers.revision_id,
          public.user_ebook_answers.client_event_id
        );
  get diagnostics v_written = row_count;

  return jsonb_build_object('id', v_id, 'status', case when v_written > 0 then 'accepted' else 'conflict' end);
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_write_answer_event(p_user_id uuid, p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone, p_client_event_id text) FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_write_answer_event(p_user_id uuid, p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone, p_client_event_id text) is '
domain: ebooks
primary_entity: user_ebook_answers
purpose: Shared write of one learner answer event: check scope and access, record the client event id once (a repeat returns duplicate without touching the row or taking a new time), then merge by (client_event_at at millisecond precision, tombstone first, revision_id, client_event_id) where a tombstone carries deleted_at = client_event_at and keeps the stored revision_id and answer_json; returns {id, status} with status accepted, conflict or duplicate
reads: ebook_chapter_revisions, ebooks, ebook_chapters, user_ebook_answers, user_ebook_answer_events
writes: user_ebook_answers, user_ebook_answer_events
access: internal (called by fc_ebooks_upsert_answer and fc_ebooks_record_answer_event)
sync_impact: user_ebooks
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_answer(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_revision_id uuid,
  p_exercise_version integer,
  p_block_id text,
  p_item_id text,
  p_answer_json jsonb,
  p_is_checked boolean,
  p_is_correct boolean,
  p_client_event_at timestamp with time zone,
  p_deleted_at timestamp with time zone
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  return private.fc_ebooks_write_answer_event(
    (select auth.uid()), p_ebook_id, p_chapter_id, p_revision_id, p_exercise_version, p_block_id, p_item_id,
    p_answer_json, p_is_checked, p_is_correct, p_client_event_at, p_deleted_at, null
  ) ->> 'id';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_answer(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_answer(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone) TO authenticated;

comment on function public.fc_ebooks_upsert_answer(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone) is '
domain: ebooks
primary_entity: user_ebook_answers
purpose: Earlier answer contract kept for clients released before fc_ebooks_record_answer_event: merge one learner answer through the shared answer write without a client event id and return the row id as text
reads: ebooks, ebook_chapters, ebook_chapter_revisions, user_ebook_answers
writes: user_ebook_answers
access: authenticated (own row)
sync_impact: user_ebooks
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_record_answer_event(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_revision_id uuid,
  p_exercise_version integer,
  p_block_id text,
  p_item_id text,
  p_answer_json jsonb,
  p_is_checked boolean,
  p_is_correct boolean,
  p_client_event_at timestamp with time zone,
  p_deleted_at timestamp with time zone,
  p_client_event_id text
) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_event_id text := btrim(coalesce(p_client_event_id, ''));
begin
  if char_length(v_event_id) not between 1 and 128 then
    raise exception 'client_event_id must be 1 to 128 characters' using errcode = '22023';
  end if;
  return private.fc_ebooks_write_answer_event(
    (select auth.uid()), p_ebook_id, p_chapter_id, p_revision_id, p_exercise_version, p_block_id, p_item_id,
    p_answer_json, p_is_checked, p_is_correct, p_client_event_at, p_deleted_at, v_event_id
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_record_answer_event(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone, p_client_event_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_record_answer_event(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone, p_client_event_id text) TO authenticated;

comment on function public.fc_ebooks_record_answer_event(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone, p_client_event_id text) is '
domain: ebooks
primary_entity: user_ebook_answers
purpose: Record one offline-first learner answer event (answer, check or reset) identified by a client event id: a repeat of an event already recorded returns duplicate and changes nothing; otherwise merge by event time at millisecond precision, tombstone first, then revision_id and client_event_id; returns {id, status} with status accepted, conflict or duplicate
reads: ebooks, ebook_chapters, ebook_chapter_revisions, user_ebook_answers, user_ebook_answer_events
writes: user_ebook_answers, user_ebook_answer_events
access: authenticated (own row)
sync_impact: user_ebooks
';

ALTER TABLE public.ebook_deck_links ADD COLUMN is_visible boolean DEFAULT false NOT NULL;

CREATE OR REPLACE FUNCTION private.fc_ebooks_check_deck_link_visible(p_ebook_id uuid, p_language_id smallint) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1
    from public.ebooks b
    join public.ebook_translation_languages tl on tl.ebook_id = b.id and tl.language_id = p_language_id
    where b.id = p_ebook_id
      and b.is_visible
      and b.access_mode = 'public_authenticated'
      and tl.is_visible
  );
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_check_deck_link_visible(p_ebook_id uuid, p_language_id smallint) FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_check_deck_link_visible(p_ebook_id uuid, p_language_id smallint) is '
domain: ebooks
primary_entity: ebook_deck_link
purpose: Tell whether a deck link of one ebook and translation language may sync to learners: the ebook is visible and public to signed-in learners and that same ebook shows that translation language
reads: ebooks, ebook_translation_languages
writes: none
access: internal
sync_impact: global_ebook_catalogue
';

CREATE OR REPLACE FUNCTION private.fc_ebooks_set_deck_link_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  new.is_visible := private.fc_ebooks_check_deck_link_visible(new.ebook_id, new.translation_language_id);
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_set_deck_link_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_set_deck_link_visibility_trigger() is '
domain: ebooks
primary_entity: ebook_deck_link
purpose: Trigger: compute ebook_deck_links.is_visible (its own ebook visible and public, and the same ebook shows the link translation language) before a deck link is written
reads: ebooks, ebook_translation_languages
writes: ebook_deck_links
access: trigger
sync_impact: global_ebook_catalogue
';

CREATE OR REPLACE FUNCTION private.fc_ebooks_sync_deck_link_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_ebook_id uuid;
begin
  if tg_table_name = 'ebooks' then
    v_ebook_id := new.id;
  elsif tg_op = 'DELETE' then
    v_ebook_id := old.ebook_id;
  else
    v_ebook_id := new.ebook_id;
  end if;
  update public.ebook_deck_links d
  set is_visible = private.fc_ebooks_check_deck_link_visible(d.ebook_id, d.translation_language_id)
  where d.ebook_id = v_ebook_id
    and d.is_visible is distinct from private.fc_ebooks_check_deck_link_visible(d.ebook_id, d.translation_language_id);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_sync_deck_link_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_sync_deck_link_visibility_trigger() is '
domain: ebooks
primary_entity: ebook_deck_link
purpose: Trigger: after an ebook changes visibility or access mode, or one of its translation languages is written or removed, recompute is_visible of that ebook deck links
reads: ebooks, ebook_translation_languages, ebook_deck_links
writes: ebook_deck_links
access: trigger
sync_impact: global_ebook_catalogue
';

UPDATE public.ebook_deck_links d
SET is_visible = private.fc_ebooks_check_deck_link_visible(d.ebook_id, d.translation_language_id);

CREATE TRIGGER trg_ebook_deck_links__before_write_visibility BEFORE INSERT OR UPDATE ON public.ebook_deck_links
    FOR EACH ROW EXECUTE FUNCTION private.fc_ebooks_set_deck_link_visibility_trigger();
CREATE TRIGGER trg_ebooks__after_update_deck_link_visibility AFTER UPDATE ON public.ebooks
    FOR EACH ROW
    WHEN (OLD.is_visible IS DISTINCT FROM NEW.is_visible OR OLD.access_mode IS DISTINCT FROM NEW.access_mode)
    EXECUTE FUNCTION private.fc_ebooks_sync_deck_link_visibility_trigger();
CREATE TRIGGER trg_ebook_translation_languages__after_write_deck_link_visibility AFTER INSERT OR UPDATE OR DELETE ON public.ebook_translation_languages
    FOR EACH ROW EXECUTE FUNCTION private.fc_ebooks_sync_deck_link_visibility_trigger();

REVOKE INSERT, UPDATE ON TABLE public.user_ebook_answers FROM authenticated;
DROP POLICY user_ebook_answers__insert__owner ON public.user_ebook_answers;
DROP POLICY user_ebook_answers__update__owner ON public.user_ebook_answers;
