CREATE OR REPLACE FUNCTION public.fc_exams_start_attempt(p_version uuid, p_mode text, p_skill text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_version public.exam_versions;
  v_attempt public.exam_attempts;
  v_seconds integer;
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_exams_close_overdue_attempts();
  if p_mode is null or p_mode not in ('practice', 'mock') or (p_mode = 'mock') <> (p_skill is null) then
    raise exception 'a mock attempt covers the whole exam; a practice attempt covers one section' using errcode = '22023';
  end if;
  select * into v_version from public.exam_versions where id = p_version;
  if not found then
    raise exception 'unknown exam version' using errcode = '22023';
  end if;
  if p_skill is not null and not exists (select 1 from public.exam_version_index q where q.version_id = p_version and q.skill = p_skill) then
    raise exception 'the exam has no such section' using errcode = '22023';
  end if;
  -- Two requests starting the same scope at once wait for each other here, so the second one finds the first one's attempt.
  perform pg_advisory_xact_lock(hashtextextended(concat_ws(':', 'exam_start_attempt', v_user, p_version, p_mode, p_skill), 0));
  select * into v_attempt from public.exam_attempts a
  where a.user_id = v_user and a.version_id = p_version and a.mode = p_mode and coalesce(a.skill, '') = coalesce(p_skill, '') and a.status = 'in_progress' and not a.trial
  order by a.started_at desc, a.id
  limit 1;
  if found then
    return public.fc_exams_get_attempt_payload(v_attempt);
  end if;
  if v_version.unpublished_at is not null or v_version.trial then
    raise exception 'this exam is closed for new attempts' using errcode = '23514';
  end if;
  -- TPK-KIND-02/05: a new attempt fits the exam's kind; a running one of the other mode (from before the split) is returned above.
  perform public.fc_exams_assert_attempt_mode(v_version.exam_id, p_mode);
  v_seconds := v_version.total_seconds;
  insert into public.exam_attempts (user_id, version_id, mode, skill, deadline_at)
  values (v_user, p_version, p_mode, p_skill, case when p_mode = 'mock' then now() + make_interval(secs => v_seconds) end)
  returning * into v_attempt;
  return public.fc_exams_get_attempt_payload(v_attempt);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_start_attempt(p_version uuid, p_mode text, p_skill text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_start_attempt(p_version uuid, p_mode text, p_skill text) TO authenticated;

comment on function public.fc_exams_start_attempt(p_version uuid, p_mode text, p_skill text) is '
domain: exams
primary_entity: attempt
purpose: Start attempt
reads: exam_versions, exams, exam_version_index, exam_attempts
writes: none
access: authenticated
sync_impact: none
';
