-- fc_exams_update_exam: the third way of bringing the audio, a file per question ('per_question'): the groups' own files are dropped; in any other way the
-- questions carry no audio. Rollback: restore the previous body (20261120102300_create_exams_functions.sql).

CREATE OR REPLACE FUNCTION public.fc_exams_update_exam(p_id uuid, p_title text, p_code text, p_audio_mode text, p_audio_media_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_skill text;
  v_media uuid := case when p_audio_mode = 'single' then p_audio_media_id end;
begin
  perform public.fc_exams_assert_exam_authoring(p_id);
  v_skill := (public.fc_exams_get_section(p_id)).skill;
  perform public.fc_exams_assert_audio_mode(v_skill, p_audio_mode);
  perform public.fc_exams_assert_exam_media(p_id, v_media, 'audio');
  update public.exams
  set title = btrim(p_title), code = lower(btrim(p_code)), audio_mode = p_audio_mode, audio_media_id = v_media, updated_at = now()
  where id = p_id;
  if p_audio_mode = 'single' then
    update public.question_groups g
    set media_id = v_media, kind = public.fc_exams_get_group_kind(g.skill, v_media, g.body), updated_at = now()
    from public.exam_items i where i.exam_id = p_id and i.group_id = g.id;
  elsif p_audio_mode in ('per_group', 'per_question') then
    update public.question_groups g set audio_start_ms = null, updated_at = now()
    from public.exam_items i where i.exam_id = p_id and i.group_id = g.id and g.audio_start_ms is not null;
  end if;
  -- A file per question belongs to the questions only: the groups' own files are dropped; in any other way of bringing the audio the questions carry no audio.
  if p_audio_mode = 'per_question' then
    update public.question_groups g set media_id = null, kind = public.fc_exams_get_group_kind(g.skill, null, g.body), updated_at = now()
    from public.exam_items i where i.exam_id = p_id and i.group_id = g.id and g.media_id is not null;
  elsif p_audio_mode is not null then
    update public.questions q set media_id = null, updated_at = now()
    from public.exam_items i, public.media_assets m where i.exam_id = p_id and q.group_id = i.group_id and m.id = q.media_id and m.kind = 'audio';
  end if;
  perform public.fc_exams_write_exam_audit(p_id, 'exam.updated', 'exam', p_id);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_update_exam(p_id uuid, p_title text, p_code text, p_audio_mode text, p_audio_media_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_update_exam(p_id uuid, p_title text, p_code text, p_audio_mode text, p_audio_media_id uuid) TO authenticated;

comment on function public.fc_exams_update_exam(p_id uuid, p_title text, p_code text, p_audio_mode text, p_audio_media_id uuid) is '
domain: exams
primary_entity: exam
purpose: Update exam
reads: exam_items
writes: exams, question_groups
access: authenticated
sync_impact: exams
';
