CREATE OR REPLACE FUNCTION public.fc_exams_get_arena_status(p_event public.exam_arena_events) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select case when now() < p_event.starts_at then 'scheduled' when now() < p_event.ends_at then 'live' else 'closed' end
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_arena_status(p_event public.exam_arena_events) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_arena_status(p_event public.exam_arena_events) is '
domain: exams
primary_entity: arena_event
purpose: Get the status of a live mock arena event at the current time (scheduled, live or closed)
reads: none
writes: none
access: internal
sync_impact: none
';
