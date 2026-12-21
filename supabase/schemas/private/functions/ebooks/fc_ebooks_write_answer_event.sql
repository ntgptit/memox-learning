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
