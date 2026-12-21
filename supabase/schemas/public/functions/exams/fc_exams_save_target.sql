CREATE OR REPLACE FUNCTION public.fc_exams_save_target(p_target jsonb) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
  v_format uuid;
  v_level integer;
  v_score integer;
  v_minutes integer;
  v_updated timestamptz;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_target is null or jsonb_typeof(p_target) <> 'object' then
    raise exception 'an exam target is an object' using errcode = '22023';
  end if;
  v_id := nullif(p_target->>'id', '')::uuid;
  v_format := nullif(p_target->>'format_id', '')::uuid;
  if v_id is null or v_format is null or not exists (select 1 from public.exam_formats f where f.id = v_format) then
    raise exception 'unknown exam format' using errcode = '22023';
  end if;
  v_level := (p_target->>'target_level')::integer;
  v_score := (p_target->>'target_score')::integer;
  v_minutes := coalesce((p_target->>'daily_minutes')::integer, 15);
  if v_level is null or v_level not between 1 and 20 then
    raise exception 'the target level is 1 to 20' using errcode = '22023';
  end if;
  if v_score is not null and v_score < 0 then
    raise exception 'the target score is never negative' using errcode = '22023';
  end if;
  if v_minutes not between 5 and 180 then
    raise exception 'the daily minutes are 5 to 180' using errcode = '22023';
  end if;
  v_updated := least(coalesce((p_target->>'updated_at')::timestamptz, now()), now());
  insert into public.exam_targets as t (id, user_id, format_id, target_level, target_score, exam_date, daily_minutes, updated_at)
  values (v_id, v_user, v_format, v_level, v_score, (p_target->>'exam_date')::date, v_minutes, v_updated)
  on conflict (user_id, format_id) do update set
    target_level = excluded.target_level,
    target_score = excluded.target_score,
    exam_date = excluded.exam_date,
    daily_minutes = excluded.daily_minutes,
    updated_at = excluded.updated_at
  where t.updated_at <= excluded.updated_at;
  return 'saved';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_target(p_target jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_target(p_target jsonb) TO authenticated;

comment on function public.fc_exams_save_target(p_target jsonb) is '
domain: exams
primary_entity: target
purpose: Save exam target
reads: exam_formats, exam_targets
writes: exam_targets
access: authenticated
sync_impact: exam_targets
';
