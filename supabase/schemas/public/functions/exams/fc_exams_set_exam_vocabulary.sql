CREATE OR REPLACE FUNCTION public.fc_exams_set_exam_vocabulary(p_id uuid, p_deck_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('exams.edit');
  if p_deck_id is not null and not exists (select 1 from public.curated_decks where id = p_deck_id) then
    raise exception 'unknown curated deck' using errcode = '23503';
  end if;
  update public.exams set vocabulary_deck_id = p_deck_id, updated_at = now() where id = p_id;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit('exam.vocabulary_set', 'exam', p_id::text, null, jsonb_build_object('deck', p_deck_id));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_set_exam_vocabulary(p_id uuid, p_deck_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_set_exam_vocabulary(p_id uuid, p_deck_id uuid) TO authenticated;

comment on function public.fc_exams_set_exam_vocabulary(p_id uuid, p_deck_id uuid) is '
domain: exams
primary_entity: exam_vocabulary
purpose: Set exam vocabulary
reads: curated_decks
writes: exams
access: authenticated
sync_impact: exams
';
