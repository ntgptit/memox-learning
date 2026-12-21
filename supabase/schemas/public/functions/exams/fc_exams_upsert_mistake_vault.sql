CREATE OR REPLACE FUNCTION public.fc_exams_upsert_mistake_vault(p_entry jsonb) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
  v_version uuid;
  v_ref text;
  v_exam uuid;
  v_skill text;
  v_box integer;
  v_wrong integer;
  v_streak integer;
  v_updated timestamptz;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_entry is null or jsonb_typeof(p_entry) <> 'object' then
    raise exception 'a mistake entry is an object' using errcode = '22023';
  end if;
  v_id := nullif(p_entry->>'id', '')::uuid;
  v_version := nullif(p_entry->>'version_id', '')::uuid;
  v_ref := p_entry->>'question_ref';
  if v_id is null or v_version is null or v_ref is null then
    raise exception 'a mistake entry names its id, version and question' using errcode = '22023';
  end if;
  select v.exam_id into v_exam from public.exam_versions v where v.id = v_version and not v.trial;
  select q.skill into v_skill from public.exam_version_index q where q.version_id = v_version and q.ref = v_ref;
  if v_exam is null or v_skill is null then
    raise exception 'unknown question' using errcode = '22023';
  end if;
  v_box := coalesce((p_entry->>'box')::integer, 1);
  v_wrong := coalesce((p_entry->>'wrong_count')::integer, 1);
  v_streak := coalesce((p_entry->>'streak')::integer, 0);
  if v_box not between 1 and 5 or v_wrong < 0 or v_streak < 0 then
    raise exception 'the box is 1 to 5 and the counters are never negative' using errcode = '22023';
  end if;
  v_updated := least(coalesce((p_entry->>'updated_at')::timestamptz, now()), now());
  insert into public.exam_mistake_vault as m (id, user_id, exam_id, version_id, question_ref, skill, box, wrong_count, streak, next_review_at, last_wrong_at, last_reviewed_at, mastered_at, created_at, updated_at)
  values (
    v_id, v_user, v_exam, v_version, v_ref, v_skill, v_box, v_wrong, v_streak,
    coalesce((p_entry->>'next_review_at')::timestamptz, now()),
    coalesce((p_entry->>'last_wrong_at')::timestamptz, now()),
    (p_entry->>'last_reviewed_at')::timestamptz,
    (p_entry->>'mastered_at')::timestamptz,
    least(coalesce((p_entry->>'created_at')::timestamptz, now()), now()),
    v_updated)
  on conflict (user_id, version_id, question_ref) do update set
    box = excluded.box,
    wrong_count = excluded.wrong_count,
    streak = excluded.streak,
    next_review_at = excluded.next_review_at,
    last_wrong_at = excluded.last_wrong_at,
    last_reviewed_at = excluded.last_reviewed_at,
    mastered_at = excluded.mastered_at,
    updated_at = excluded.updated_at
  where m.updated_at <= excluded.updated_at;
  return 'saved';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_upsert_mistake_vault(p_entry jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_upsert_mistake_vault(p_entry jsonb) TO authenticated;

comment on function public.fc_exams_upsert_mistake_vault(p_entry jsonb) is '
domain: exams
primary_entity: mistake_vault
purpose: Upsert mistake vault entry
reads: exam_versions, exam_version_index, exam_mistake_vault
writes: exam_mistake_vault
access: authenticated
sync_impact: exam_mistake_vault
';
