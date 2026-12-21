-- fc_exams_save_group: a group made from a template may carry its own lead-in (a round that worded it differently, owner 2026-12-03); a blank one
-- goes back to the template's. The layout (options, columns, prompts) still follows the template.
-- Definition: supabase/schemas/public/functions/exams/fc_exams_save_group.sql
-- Rollback plan: restore the body of migration 20261123103000_alter_fc_exams_save_group_per_question.sql.

CREATE OR REPLACE FUNCTION public.fc_exams_save_group(p_exam uuid, p_id uuid, p_group jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_skill text;
  v_id uuid := p_id;
  v_media uuid;
  v_body text := btrim(coalesce(p_group ->> 'body', ''));
  v_source uuid;
  v_example jsonb := nullif(p_group -> 'example', 'null'::jsonb);
  v_template public.exam_blueprint_groups;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  if p_id is not null then
    perform public.fc_exams_assert_exam_group(p_exam, p_id);
    -- A group made from a template keeps the template's layout; its lead-in is the template's unless the exam words it differently.
    select tg.* into v_template from public.question_groups g join public.exam_blueprint_groups tg on tg.id = g.template_group_id where g.id = p_id;
  elsif exists (
    select 1 from public.exam_items i join public.question_groups g on g.id = i.group_id where i.exam_id = p_exam and g.template_group_id is not null
  ) then
    raise exception 'the groups of this exam follow its template' using errcode = '23514';
  end if;
  select * into v_exam from public.exams where id = p_exam;
  v_skill := (public.fc_exams_get_section(p_exam)).skill;
  v_media := case
    when v_exam.audio_mode = 'single' then v_exam.audio_media_id
    when v_exam.audio_mode = 'per_question' then null
    else nullif(p_group ->> 'media_id', '')::uuid
  end;
  if v_exam.audio_mode is distinct from 'single' then
    perform public.fc_exams_assert_exam_media(p_exam, v_media, case when v_skill = 'listening' then 'audio' else 'image' end);
  end if;
  perform public.fc_questions_assert_group_example(v_example);
  if public.fc_exams_check_personal(p_exam) then
    v_source := public.fc_content_get_self_authored_source_id();
  else
    v_source := coalesce(nullif(p_group ->> 'source_id', '')::uuid, public.fc_content_get_self_authored_source_id());
    if not exists (select 1 from public.content_sources where id = v_source and archived_at is null) then
      raise exception 'unknown or archived source' using errcode = '23503';
    end if;
  end if;
  if p_id is null then
    insert into public.question_groups (
      skill, kind, body, transcript, media_id, audio_start_ms, instruction, example, option_kind, option_columns, prompt_mode,
      source_id, owner_user_id, owner_org_id, created_by)
    values (
      v_skill, public.fc_exams_get_group_kind(v_skill, v_media, v_body), v_body, btrim(coalesce(p_group ->> 'transcript', '')), v_media,
      case when v_exam.audio_mode = 'single' then (p_group ->> 'audio_start_ms')::integer end,
      btrim(coalesce(p_group ->> 'instruction', '')), v_example,
      coalesce(p_group ->> 'option_kind', 'text'), coalesce((p_group ->> 'option_columns')::smallint, 1),
      coalesce(p_group ->> 'prompt_mode', 'shown'), v_source, v_exam.owner_user_id, v_exam.owner_org_id, (select auth.uid()))
    returning id into v_id;
    insert into public.exam_items (exam_id, position, group_id)
    values (p_exam, coalesce((select max(position) from public.exam_items where exam_id = p_exam), 0) + 1, v_id);
  else
    update public.question_groups
    set kind = public.fc_exams_get_group_kind(v_skill, v_media, v_body), body = v_body,
        transcript = btrim(coalesce(p_group ->> 'transcript', '')), media_id = v_media,
        audio_start_ms = case when v_exam.audio_mode = 'single' then (p_group ->> 'audio_start_ms')::integer end,
        -- A template group may carry a lead-in of its own (a round that worded it differently); a blank one goes back to the template's.
        instruction = case
          when v_template.id is null then btrim(coalesce(p_group ->> 'instruction', ''))
          when p_group ? 'instruction' then coalesce(nullif(btrim(p_group ->> 'instruction'), ''), v_template.instruction)
          else instruction
        end, example = v_example,
        option_kind = coalesce(v_template.option_kind, p_group ->> 'option_kind', 'text'),
        option_columns = coalesce(v_template.option_columns, (p_group ->> 'option_columns')::smallint, 1),
        prompt_mode = coalesce(v_template.prompt_mode, p_group ->> 'prompt_mode', 'shown'), source_id = v_source, updated_at = now()
    where id = p_id;
  end if;
  perform public.fc_exams_write_exam_audit(p_exam, 'exam.group_saved', 'question_group', v_id);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_group(p_exam uuid, p_id uuid, p_group jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_group(p_exam uuid, p_id uuid, p_group jsonb) TO authenticated;

comment on function public.fc_exams_save_group(p_exam uuid, p_id uuid, p_group jsonb) is '
domain: exams
primary_entity: group
purpose: Save group
reads: exams, content_sources, exam_items
writes: question_groups
access: authenticated
sync_impact: none
';
