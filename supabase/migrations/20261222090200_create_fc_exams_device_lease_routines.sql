-- TPK-CLI-60: the attempt screen takes the lease, renews it while it is open, and frees it on leaving.
-- Rollback plan: drop function public.fc_exams_claim_device_lease(text, uuid); drop function public.fc_exams_release_device_lease(text, uuid).
CREATE OR REPLACE FUNCTION public.fc_exams_claim_device_lease(p_device_id text, p_attempt_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  if p_attempt_id is null or p_device_id is null or char_length(p_device_id) not between 1 and 64 then
    raise exception 'a lease needs a device id and an attempt' using errcode = '22023';
  end if;
  -- One statement, so of two devices that ask at the same time exactly one gets the row.
  insert into public.exam_device_leases as l (user_id, device_id, attempt_id, leased_until)
  values ((select auth.uid()), p_device_id, p_attempt_id, now() + interval '90 seconds')
  on conflict (user_id) do update
     set device_id = excluded.device_id, attempt_id = excluded.attempt_id, leased_until = excluded.leased_until, updated_at = now()
   where l.device_id = excluded.device_id or l.leased_until <= now();
  return found;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_claim_device_lease(p_device_id text, p_attempt_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_claim_device_lease(p_device_id text, p_attempt_id uuid) TO authenticated;

comment on function public.fc_exams_claim_device_lease(p_device_id text, p_attempt_id uuid) is '
domain: exams
primary_entity: device_lease
purpose: Take or renew the exam of the account for one device for 90 seconds; false when another device holds it
reads: exam_device_leases
writes: exam_device_leases
access: authenticated
sync_impact: none
';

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
