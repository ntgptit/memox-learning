CREATE OR REPLACE FUNCTION public.fc_exams_get_class_weak_spots(p_class_id uuid, p_version_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  if p_class_id is null or not public.fc_classes_check_class_teacher(p_class_id) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  return (
    with class_attempts as (
      select a.id, a.user_id, a.version_id, r.total_score, r.max_score, r.detail
      from public.class_assignments ca
      join public.exam_attempts a on a.assignment_id = ca.id
      join public.exam_results r on r.attempt_id = a.id
      join public.class_members m on m.class_id = ca.class_id and m.user_id = a.user_id and m.role = 'student' and m.left_at is null
      where ca.class_id = p_class_id and not a.trial and a.status in ('submitted', 'expired') and a.assignment_status = 'counted'
    ),
    attempts as (
      select x.* from class_attempts x where p_version_id is null or x.version_id = p_version_id
    ),
    details as (
      select distinct on (x.id, d.item ->> 'ref') x.id as attempt_id, x.user_id, x.version_id, d.item ->> 'ref' as ref,
        case when jsonb_typeof(d.item -> 'answered') = 'boolean' then (d.item ->> 'answered')::boolean else false end as answered,
        (d.item ->> 'correct')::boolean as correct
      from attempts x
      cross join lateral jsonb_array_elements(case when jsonb_typeof(x.detail) = 'array' then x.detail else '[]'::jsonb end) as d(item)
      where jsonb_typeof(d.item) = 'object' and jsonb_typeof(d.item -> 'ref') = 'string' and jsonb_typeof(d.item -> 'correct') = 'boolean'
      order by x.id, d.item ->> 'ref'
    ),
    answers as (
      select d.attempt_id, d.user_id, d.version_id, d.ref, q.number, q.skill, d.answered, d.correct
      from details d
      cross join lateral (select vq.number, vq.skill from public.fc_exams_list_version_questions(d.version_id) vq where vq.ref = d.ref) q
    ),
    questions as (
      select q.version_id, q.ref, min(q.number) as number, min(q.skill) as skill, count(*) as attempt_count,
        count(*) filter (where q.answered and not q.correct) as wrong_count, count(*) filter (where not q.answered) as blank_count,
        round(count(*) filter (where not q.correct)::numeric / count(*), 4) as wrong_rate
      from answers q
      group by q.version_id, q.ref
    ),
    skills as (
      select s.user_id, s.skill, count(*) filter (where s.correct)::numeric / count(*) as share
      from answers s
      group by s.user_id, s.skill
    ),
    students as (
      select x.user_id, count(*) as attempt_count, round(avg(100.0 * x.total_score / nullif(x.max_score, 0)), 1) as average_percent
      from attempts x
      group by x.user_id
    ),
    versions as (
      select v.id as version_id, v.exam_id, x.title as exam_title, v.version as version_number, v.unpublished_at is null as available
      from public.exam_versions v
      join public.exams x on x.id = v.exam_id
      where v.id in (select c.version_id from class_attempts c union select dr.version_id from public.class_remediation_drills dr where dr.class_id = p_class_id)
    )
    select jsonb_build_object(
      'classId', p_class_id,
      'versionId', p_version_id,
      'attemptCount', (select count(*) from attempts),
      'versions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'versionId', t.version_id, 'examId', t.exam_id, 'examTitle', t.exam_title, 'versionNumber', t.version_number, 'available', t.available
        ) order by t.available desc, t.exam_title, t.version_number desc, t.version_id)
        from versions t
      ), '[]'::jsonb),
      'questions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'versionId', t.version_id, 'ref', t.ref, 'number', t.number, 'skill', t.skill, 'attemptCount', t.attempt_count,
          'wrongCount', t.wrong_count, 'blankCount', t.blank_count, 'wrongRate', t.wrong_rate
        ) order by t.wrong_rate desc, t.attempt_count desc, t.number, t.version_id)
        from (select * from questions q order by q.wrong_rate desc, q.attempt_count desc, q.number, q.version_id limit 50) t
      ), '[]'::jsonb),
      'studentsNeedingHelp', coalesce((
        select jsonb_agg(jsonb_build_object(
          'userId', t.user_id, 'displayName', t.display_name, 'attemptCount', t.attempt_count,
          'averagePercent', t.average_percent, 'weakestSkill', t.weakest_skill
        ) order by t.average_percent nulls last, t.user_id)
        from (
          select s.user_id, p.display_name, s.attempt_count, s.average_percent,
            (select k.skill from skills k where k.user_id = s.user_id order by k.share, k.skill limit 1) as weakest_skill
          from students s
          left join public.user_profiles p on p.user_id = s.user_id
          order by s.average_percent nulls last, s.user_id
          limit 20
        ) t
      ), '[]'::jsonb),
      'remediations', coalesce((
        select jsonb_agg(public.fc_exams_get_remediation_json(d) order by d.created_at desc, d.id)
        from public.class_remediation_drills d
        where d.class_id = p_class_id and (p_version_id is null or d.version_id = p_version_id)
      ), '[]'::jsonb)
    )
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_class_weak_spots(p_class_id uuid, p_version_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_class_weak_spots(p_class_id uuid, p_version_id uuid) TO authenticated;

comment on function public.fc_exams_get_class_weak_spots(p_class_id uuid, p_version_id uuid) is '
domain: exams
primary_entity: class_weak_spot
purpose: Get the weak spots of a class for its teacher from the counted assignment attempts of its students (numbers and skills from the version index, each question of an attempt once): the most missed questions, the students needing help, the remediation drills already set and every exam version of the class to filter by
reads: classes, class_members, org_members, class_assignments, exam_attempts, exam_results, exam_version_index, exam_version_keys, user_profiles, class_remediation_drills, exam_versions, exams
writes: none
access: authenticated
sync_impact: none
';
