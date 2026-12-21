CREATE OR REPLACE FUNCTION public.fc_exams_get_arena_entry_json(p_entry public.exam_arena_entries) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_entry.id, 'eventId', p_entry.event_id, 'attemptId', p_entry.attempt_id, 'totalScore', p_entry.total_score,
    'maxScore', p_entry.max_score, 'durationMs', p_entry.duration_ms, 'publicOptIn', p_entry.public_opt_in,
    'displayName', p_entry.display_name, 'joinedAt', p_entry.joined_at, 'submittedAt', p_entry.submitted_at
  )
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_arena_entry_json(p_entry public.exam_arena_entries) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_arena_entry_json(p_entry public.exam_arena_entries) is '
domain: exams
primary_entity: arena_entry
purpose: Get the JSON of a live mock arena entry, for its owner only
reads: none
writes: none
access: internal
sync_impact: none
';
