CREATE OR REPLACE FUNCTION public.fc_exams_delete_target(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  delete from public.exam_targets t where t.id = p_id and t.user_id = (select auth.uid());
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_target(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_delete_target(p_id uuid) TO authenticated;

comment on function public.fc_exams_delete_target(p_id uuid) is '
domain: exams
primary_entity: target
purpose: Delete exam target
reads: exam_targets
writes: exam_targets
access: authenticated
sync_impact: exam_targets
';
