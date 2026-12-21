-- An inactive exam type or format stops new exams only (TPK-BPR-05, P4 design §6.1). Rollback: the previous body of fc_exams_create_exam is in 20261208100000_add_exam_kind.sql.

CREATE OR REPLACE FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text DEFAULT 'test'::text) RETURNS uuid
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
  -- An exam type or format out of use only stops new exams (TPK-BPR-05); exams made before keep working.
  if exists (
    select 1 from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id left join public.exam_types t on t.id = f.type_id
    where b.id = p_blueprint_id and (not f.active or (t.id is not null and not t.active))
  ) then
    raise exception 'the exam type or format of this frame is not in use' using errcode = '23514';
  end if;
  select skill into v_skill from public.exam_blueprint_sections where blueprint_id = p_blueprint_id order by position limit 1;
  perform public.fc_exams_assert_audio_mode(v_skill, p_audio_mode);
  if coalesce(p_kind, '') not in ('test', 'practice') then
    raise exception 'an exam is a test or a practice exam' using errcode = '23514';
  end if;
  insert into public.exams (code, title, blueprint_id, audio_mode, owner_user_id, created_by, kind)
  values (coalesce(nullif(lower(btrim(p_code)), ''), public.fc_exams_generate_exam_code(p_blueprint_id)), btrim(p_title), p_blueprint_id, p_audio_mode,
          case when coalesce(p_personal, false) then (select auth.uid()) end, (select auth.uid()), p_kind)
  returning id into v_id;
  perform public.fc_exams_write_exam_audit(v_id, 'exam.created', 'exam', v_id);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text) TO authenticated;

comment on function public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text) is '
domain: exams
primary_entity: exam
purpose: Create exam of one kind, test or practice (the code is generated when none is given)
reads: exam_blueprints, exam_formats, exam_types, exam_blueprint_sections, exams
writes: none
access: authenticated
sync_impact: none
';
