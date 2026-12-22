CREATE OR REPLACE FUNCTION public.fc_exams_release_device_lease(p_device_id text, p_attempt_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  delete from public.exam_device_leases
   where user_id = (select auth.uid()) and device_id = p_device_id and attempt_id = p_attempt_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_release_device_lease(p_device_id text, p_attempt_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_release_device_lease(p_device_id text, p_attempt_id uuid) TO authenticated;

comment on function public.fc_exams_release_device_lease(p_device_id text, p_attempt_id uuid) is '
domain: exams
primary_entity: device_lease
purpose: Free the exam of the account when the device that holds it leaves the attempt
reads: exam_device_leases
writes: exam_device_leases
access: authenticated
sync_impact: none
';
