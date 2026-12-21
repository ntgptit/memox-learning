CREATE OR REPLACE FUNCTION public.fc_exams_get_writing_submission_json(p_submission public.exam_writing_submissions) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_submission.id, 'promptId', p_submission.prompt_id, 'assignmentId', p_submission.assignment_id,
    'body', p_submission.body, 'charCount', p_submission.char_count, 'status', p_submission.status,
    'aiRubric', p_submission.ai_rubric, 'teacherScore', p_submission.teacher_score, 'teacherFeedback', p_submission.teacher_feedback,
    'teacherId', p_submission.teacher_id, 'submittedAt', p_submission.submitted_at, 'gradedAt', p_submission.graded_at,
    'updatedAt', p_submission.updated_at
  )
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_writing_submission_json(p_submission public.exam_writing_submissions) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_writing_submission_json(p_submission public.exam_writing_submissions) is '
domain: exams
primary_entity: writing_submission
purpose: Get the JSON of a writing submission
reads: none
writes: none
access: internal
sync_impact: none
';
