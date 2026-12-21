CREATE OR REPLACE FUNCTION public.fc_exams_list_my_remediations() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return coalesce((
    select jsonb_agg(public.fc_exams_get_remediation_json(d) || jsonb_build_object('className', c.name)
      order by d.due_at nulls last, d.created_at desc, d.id)
    from public.class_remediation_drills d
    join public.classes c on c.id = d.class_id and c.archived_at is null
    join public.class_members m on m.class_id = d.class_id and m.user_id = (select auth.uid()) and m.role = 'student' and m.left_at is null
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_my_remediations() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_my_remediations() TO authenticated;

comment on function public.fc_exams_list_my_remediations() is '
domain: exams
primary_entity: class_remediation
purpose: List the remediation drills of the classes the signed-in user is an active student of
reads: class_remediation_drills, classes, class_members, exam_versions, exams, exam_version_index
writes: none
access: authenticated
sync_impact: none
';
