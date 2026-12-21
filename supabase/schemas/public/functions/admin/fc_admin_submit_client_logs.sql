CREATE OR REPLACE FUNCTION public.fc_admin_submit_client_logs(entries jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  uid uuid := auth.uid();
  accepted integer;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries) not between 1 and 100 then
    raise exception 'entries must be a JSON array of 1 to 100 log rows' using errcode = '22023';
  end if;

  insert into public.client_logs (id, owner_id, device_id, session_id, occurred_at, level, logger, message, details, context, app_version)
  select
    (e ->> 'id')::uuid,
    uid,
    (e ->> 'device_id')::uuid,
    (e ->> 'session_id')::uuid,
    (e ->> 'occurred_at')::timestamptz,
    e ->> 'level',
    e ->> 'logger',
    e ->> 'message',
    e ->> 'details',
    coalesce(e -> 'context', '{}'::jsonb),
    e ->> 'app_version'
  from jsonb_array_elements(entries) as e
  on conflict (id) do nothing;

  get diagnostics accepted = row_count;
  return accepted;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_submit_client_logs(entries jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_submit_client_logs(entries jsonb) TO authenticated;

comment on function public.fc_admin_submit_client_logs(entries jsonb) is '
domain: admin
primary_entity: client_logs
purpose: Submit client logs
reads: none
writes: none
access: authenticated
sync_impact: none
';
