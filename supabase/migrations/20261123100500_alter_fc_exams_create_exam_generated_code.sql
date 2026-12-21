-- fc_exams_create_exam: a null or blank p_code now means "generate one". The signature is unchanged, so callers that still send a code behave as before.
-- Rollback: restore the previous body (20261120102300_create_exams_functions.sql).

CREATE OR REPLACE FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_skill text;
begin
  perform public.fc_accounts_assert_signed_in();
  if coalesce(p_personal, false) then
    if not public.fc_accounts_check_teacher() then
      raise exception 'teacher role required' using errcode = '42501';
    end if;
  else
    perform public.fc_accounts_assert_content_editor();
  end if;
  if not exists (select 1 from public.exam_blueprints where id = p_blueprint_id) then
    raise exception 'unknown frame' using errcode = '23503';
  end if;
  if not exists (select 1 from public.exam_blueprints where id = p_blueprint_id and status = 'active') then
    raise exception 'an exam follows an active frame' using errcode = '23514';
  end if;
  select skill into v_skill from public.exam_blueprint_sections where blueprint_id = p_blueprint_id order by position limit 1;
  perform public.fc_exams_assert_audio_mode(v_skill, p_audio_mode);
  insert into public.exams (code, title, blueprint_id, audio_mode, owner_user_id, created_by)
  values (coalesce(nullif(lower(btrim(p_code)), ''), public.fc_exams_generate_exam_code(p_blueprint_id)), btrim(p_title), p_blueprint_id, p_audio_mode,
          case when coalesce(p_personal, false) then (select auth.uid()) end, (select auth.uid()))
  returning id into v_id;
  perform public.fc_exams_write_exam_audit(v_id, 'exam.created', 'exam', v_id);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean) TO authenticated;

comment on function public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean) is '
domain: exams
primary_entity: exam
purpose: Create exam (the code is generated when none is given)
reads: exam_blueprints, exam_blueprint_sections, exams
writes: none
access: authenticated
sync_impact: none
';
