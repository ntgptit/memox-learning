CREATE OR REPLACE FUNCTION public.fc_exams_list_arena_events() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
begin
  perform public.fc_accounts_assert_signed_in();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'examId', e.exam_id, 'examTitle', x.title, 'versionId', e.version_id, 'title', e.title,
      'startsAt', e.starts_at, 'endsAt', e.ends_at, 'status', public.fc_exams_get_arena_status(e),
      'participantCount', (select count(*) from public.exam_arena_entries n where n.event_id = e.id),
      'submittedCount', (select count(*) from public.exam_arena_entries n where n.event_id = e.id and n.submitted_at is not null),
      'myEntry', (select public.fc_exams_get_arena_entry_json(m) from public.exam_arena_entries m where m.event_id = e.id and m.user_id = v_user)
    ) order by e.starts_at desc, e.id)
    from public.exam_arena_events e
    join public.exams x on x.id = e.exam_id
    where e.published
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_arena_events() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_arena_events() TO authenticated;

comment on function public.fc_exams_list_arena_events() is '
domain: exams
primary_entity: arena_event
purpose: List the published live mock arena events with their status, participant counts and the entry of the signed-in learner
reads: exam_arena_events, exam_arena_entries, exams
writes: none
access: authenticated
sync_impact: none
';
