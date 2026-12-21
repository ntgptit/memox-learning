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
