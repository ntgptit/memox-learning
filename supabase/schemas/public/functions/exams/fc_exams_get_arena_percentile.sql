CREATE OR REPLACE FUNCTION public.fc_exams_get_arena_percentile(p_event_id uuid, p_score integer) RETURNS numeric
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select case when p_score is null then null else round(100.0 * count(*) filter (where e.total_score <= p_score) / nullif(count(*), 0), 1) end
  from public.exam_arena_entries e
  where e.event_id = p_event_id and e.submitted_at is not null and e.total_score is not null
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_arena_percentile(p_event_id uuid, p_score integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_arena_percentile(p_event_id uuid, p_score integer) is '
domain: exams
primary_entity: arena_standing
purpose: Get the share (0..100) of the submitted entries of a live mock arena event that scored at most a given score
reads: exam_arena_entries
writes: none
access: internal
sync_impact: none
';
