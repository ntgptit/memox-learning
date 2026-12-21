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
