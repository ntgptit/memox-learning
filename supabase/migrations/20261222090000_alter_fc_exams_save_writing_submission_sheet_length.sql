-- Writing studio: the stored length follows the 원고지 sheet (owner 2026-12-22), the same number the learner sees.
-- The app lays out the sheet and sends char_count; an older app sends none and keeps the plain character count.
-- Rollback plan: re-apply the function body of 20261216180000_create_exam_coach_and_writing_studio.sql.

CREATE OR REPLACE FUNCTION public.fc_exams_save_writing_submission(p_submission jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
  v_prompt uuid;
  v_assignment uuid;
  v_body text;
  v_submit boolean;
  v_count integer;
  v_row public.exam_writing_submissions;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_submission is null or jsonb_typeof(p_submission) <> 'object' then
    raise exception 'a writing submission is an object' using errcode = '22023';
  end if;
  v_id := nullif(p_submission->>'id', '')::uuid;
  v_prompt := nullif(p_submission->>'prompt_id', '')::uuid;
  v_assignment := nullif(p_submission->>'assignment_id', '')::uuid;
  v_body := replace(coalesce(p_submission->>'body', ''), E'\r', '');
  v_submit := coalesce((p_submission->>'submit')::boolean, false);
  if char_length(v_body) > 2000 then
    raise exception 'a writing submission holds at most 2000 characters' using errcode = '22023';
  end if;
  if v_prompt is null or not exists (select 1 from public.exam_writing_prompts p where p.id = v_prompt and p.published) then
    raise exception 'unknown writing prompt' using errcode = '22023';
  end if;
  if v_assignment is not null and not exists (
    select 1 from public.class_assignments a
    join public.class_members m on m.class_id = a.class_id and m.user_id = v_user and m.left_at is null
    where a.id = v_assignment
  ) then
    raise exception 'unknown assignment' using errcode = '22023';
  end if;
  if v_submit and btrim(v_body) = '' then
    raise exception 'write something before submitting' using errcode = '22023';
  end if;
  v_count := case when p_submission->>'char_count' ~ '^[0-9]{1,5}$' then (p_submission->>'char_count')::integer end;
  if v_count is null or v_count > 2 * char_length(v_body) + 1 then
    v_count := char_length(replace(v_body, E'\n', ''));
  end if;
  if v_id is not null then
    select * into v_row from public.exam_writing_submissions s where s.id = v_id for update;
    if v_row.id is not null and v_row.user_id <> v_user then
      raise exception 'unknown writing submission' using errcode = '22023';
    end if;
  end if;
  if v_row.id is null then
    insert into public.exam_writing_submissions (id, user_id, prompt_id, assignment_id, body, char_count, status, submitted_at, updated_at)
    values (coalesce(v_id, gen_random_uuid()), v_user, v_prompt, v_assignment, v_body, v_count,
      case when v_submit then 'submitted' else 'draft' end, case when v_submit then now() end, now())
    returning * into v_row;
  else
    if v_row.status <> 'draft' then
      raise exception 'a submitted writing can no longer change' using errcode = '55000';
    end if;
    update public.exam_writing_submissions s set
      prompt_id = v_prompt, assignment_id = v_assignment, body = v_body, char_count = v_count,
      status = case when v_submit then 'submitted' else 'draft' end,
      submitted_at = case when v_submit then now() end,
      updated_at = now()
    where s.id = v_row.id
    returning * into v_row;
  end if;
  return public.fc_exams_get_writing_submission_json(v_row);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_writing_submission(p_submission jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_writing_submission(p_submission jsonb) TO authenticated;

comment on function public.fc_exams_save_writing_submission(p_submission jsonb) is '
domain: exams
primary_entity: writing_submission
purpose: Save a draft or submit a TOPIK II writing submission of the signed-in learner; keeps the 원고지 square count the app sends when it fits the body, else counts the characters
reads: exam_writing_prompts, class_assignments, class_members, exam_writing_submissions
writes: exam_writing_submissions
access: authenticated
sync_impact: none
';
