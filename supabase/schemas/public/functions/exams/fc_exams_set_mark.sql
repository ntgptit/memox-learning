CREATE OR REPLACE FUNCTION public.fc_exams_set_mark(p_version uuid, p_question_ref text, p_bookmarked boolean, p_note text DEFAULT ''::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_note text := btrim(coalesce(p_note, ''));
begin
  perform public.fc_accounts_assert_signed_in();
  if not exists (select 1 from public.exam_attempts a where a.user_id = v_user and a.version_id = p_version)
     or not exists (select 1 from public.exam_version_index q where q.version_id = p_version and q.ref = p_question_ref) then
    raise exception 'unknown question' using errcode = '22023';
  end if;
  if not coalesce(p_bookmarked, false) and v_note = '' then
    delete from public.exam_question_marks where user_id = v_user and version_id = p_version and question_ref = p_question_ref;
    return;
  end if;
  insert into public.exam_question_marks (user_id, version_id, question_ref, bookmarked, note)
  values (v_user, p_version, p_question_ref, coalesce(p_bookmarked, false), v_note)
  on conflict (user_id, version_id, question_ref) do update set bookmarked = excluded.bookmarked, note = excluded.note, updated_at = now();
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_set_mark(p_version uuid, p_question_ref text, p_bookmarked boolean, p_note text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_set_mark(p_version uuid, p_question_ref text, p_bookmarked boolean, p_note text) TO authenticated;

comment on function public.fc_exams_set_mark(p_version uuid, p_question_ref text, p_bookmarked boolean, p_note text) is '
domain: exams
primary_entity: mark
purpose: Set mark
reads: exam_attempts, exam_version_index, exam_question_marks
writes: exam_question_marks
access: authenticated
sync_impact: exam_question_marks
';
