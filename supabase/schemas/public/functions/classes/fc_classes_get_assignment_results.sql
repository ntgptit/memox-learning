CREATE OR REPLACE FUNCTION public.fc_classes_get_assignment_results(p_assignment uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_assignment public.class_assignments;
begin
  select * into v_assignment from public.class_assignments a where a.id = p_assignment;
  if not found then
    raise exception 'unknown assignment' using errcode = '22023';
  end if;

  return jsonb_build_object(
    'assignment', public.fc_classes_get_assignment_teacher_payload(v_assignment),
    'learners', coalesce((
      with granted as (
        select distinct p.user_id
        from public.class_member_periods p
        where p.class_id = v_assignment.class_id and public.fc_classes_get_assignment_period_grants(v_assignment, p)
      ),
      attempts as (
        select x, r, x.user_id, x.id, x.received_at, x.assignment_status, x.status, r.attempt_id is not null as graded,
          r.total_score::numeric / nullif(r.max_score, 0) as share, r.total_score
        from public.exam_attempts x
        join granted g on g.user_id = x.user_id
        left join public.exam_results r on r.attempt_id = x.id
        where x.assignment_id = v_assignment.id and x.assignment_status in ('counted', 'pending_verification')
      ),
      scored as (
        select distinct on (s.user_id) s.user_id, s.x, s.r
        from attempts s
        where s.assignment_status = 'counted' and s.graded
        order by s.user_id,
          case when v_assignment.grading_policy = 'highest' then s.share end desc nulls last,
          case when v_assignment.grading_policy = 'highest' then s.total_score end desc nulls last,
          case when v_assignment.grading_policy = 'latest' then s.received_at end desc nulls last,
          case when v_assignment.grading_policy = 'latest' then s.id end desc,
          s.received_at, s.id
      ),
      learners as (
        select g.user_id, pr.display_name,
          exists (
            select 1 from public.class_members m
            where m.class_id = v_assignment.class_id and m.user_id = g.user_id and m.role = 'student' and m.left_at is null
          ) as in_class,
          case
            when exists (select 1 from attempts s where s.user_id = g.user_id and s.assignment_status = 'counted' and s.graded) then 'done'
            when exists (select 1 from attempts s where s.user_id = g.user_id and s.assignment_status = 'counted') then 'in_progress'
            when exists (select 1 from attempts s where s.user_id = g.user_id) then 'pending'
            else 'not_started'
          end as status,
          (select jsonb_build_object('attempt_id', (sc.x).id, 'total_score', (sc.r).total_score, 'max_score', (sc.r).max_score,
              'level', (sc.r).level, 'skill', (sc.x).skill, 'late', coalesce((sc.x).received_at > v_assignment.due_at, false))
            from scored sc where sc.user_id = g.user_id) as score,
          (select count(*) from attempts s where s.user_id = g.user_id and s.assignment_status = 'counted') as counted_count,
          (select count(*) from attempts s where s.user_id = g.user_id and s.assignment_status = 'pending_verification') as pending_count,
          coalesce((
            select jsonb_agg(public.fc_exams_get_attempt_teacher_payload(s.x, s.r, v_assignment.due_at) order by s.received_at, s.id)
            from attempts s where s.user_id = g.user_id
          ), '[]'::jsonb) as attempts
        from granted g
        left join public.user_profiles pr on pr.user_id = g.user_id
      )
      select jsonb_agg(jsonb_build_object(
          'user_id', l.user_id, 'display_name', l.display_name, 'in_class', l.in_class, 'status', l.status, 'score', l.score,
          'counted_count', l.counted_count, 'pending_count', l.pending_count, 'attempts', l.attempts)
        order by lower(coalesce(l.display_name, '')), l.user_id)
      from learners l
    ), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_assignment_results(p_assignment uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_assignment_results(p_assignment uuid) is '
domain: classes
primary_entity: assignment_results
purpose: Get assignment results
reads: class_assignments, class_member_periods, exam_attempts, exam_results, class_members, user_profiles
writes: none
access: internal
sync_impact: none
';
