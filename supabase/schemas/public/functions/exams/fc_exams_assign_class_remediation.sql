CREATE OR REPLACE FUNCTION public.fc_exams_assign_class_remediation(p_class_id uuid, p_version_id uuid, p_title text, p_question_refs text[], p_due_at timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_title text := btrim(coalesce(p_title, ''));
  v_count integer := coalesce(cardinality(p_question_refs), 0);
  v_id uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_class_id is null or not public.fc_classes_check_class_teacher(p_class_id) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  if char_length(v_title) not between 1 and 160 then
    raise exception 'the title holds 1 to 160 characters' using errcode = '22023';
  end if;
  if not exists (select 1 from public.exam_versions v where v.id = p_version_id and not v.trial and v.unpublished_at is null) then
    raise exception 'unknown exam version' using errcode = '22023';
  end if;
  if v_count not between 1 and 50 or array_position(p_question_refs, null) is not null
     or (select count(distinct r) from unnest(p_question_refs) as r) <> v_count then
    raise exception 'a remediation drill holds 1 to 50 different questions' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(p_question_refs) as r(ref)
    where not exists (select 1 from public.exam_version_index q where q.version_id = p_version_id and q.ref = r.ref)
  ) then
    raise exception 'unknown question' using errcode = '22023';
  end if;
  if p_due_at is not null and p_due_at <= now() then
    raise exception 'the due time is in the past' using errcode = '22023';
  end if;
  insert into public.class_remediation_drills (class_id, version_id, created_by, title, question_refs, due_at)
  values (p_class_id, p_version_id, (select auth.uid()), v_title, p_question_refs, p_due_at)
  returning id into v_id;
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assign_class_remediation(p_class_id uuid, p_version_id uuid, p_title text, p_question_refs text[], p_due_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_assign_class_remediation(p_class_id uuid, p_version_id uuid, p_title text, p_question_refs text[], p_due_at timestamp with time zone) TO authenticated;

comment on function public.fc_exams_assign_class_remediation(p_class_id uuid, p_version_id uuid, p_title text, p_question_refs text[], p_due_at timestamp with time zone) is '
domain: exams
primary_entity: class_remediation
purpose: Set a remediation drill of 1 to 50 questions of a live (not unpublished) exam version for a class, as its teacher
reads: classes, class_members, org_members, exam_versions, exam_version_index
writes: class_remediation_drills
access: authenticated
sync_impact: none
';
