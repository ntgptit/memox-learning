CREATE OR REPLACE FUNCTION public.fc_admin_set_client_log_issue_status(p_fingerprint text, p_status text, p_note text DEFAULT NULL::text, p_defect_id text DEFAULT NULL::text, p_resolved_in_version text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before public.client_log_issues;
  v_after public.client_log_issues;
begin
  if not (select public.fc_accounts_check_permission('logs.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{32}$' then
    raise exception 'a fingerprint is 32 lowercase hex characters' using errcode = '22023';
  end if;
  if p_status is null or p_status not in ('open', 'acknowledged', 'resolved', 'ignored') then
    raise exception 'unknown issue status %', p_status using errcode = '22023';
  end if;
  select * into v_before from public.client_log_issues where fingerprint = p_fingerprint for update;
  insert into public.client_log_issues as i (fingerprint, status, note, defect_id, resolved_at, resolved_in_version, updated_by, updated_at)
  values (
    p_fingerprint, p_status, nullif(btrim(p_note), ''), nullif(btrim(p_defect_id), ''),
    case when p_status = 'resolved' then now() end,
    case when p_status = 'resolved' then nullif(btrim(p_resolved_in_version), '') end,
    (select auth.uid()), now()
  )
  on conflict (fingerprint) do update set
    status = excluded.status, note = excluded.note, defect_id = excluded.defect_id, resolved_at = excluded.resolved_at,
    resolved_in_version = excluded.resolved_in_version, updated_by = excluded.updated_by, updated_at = excluded.updated_at
  returning * into v_after;
  perform public.fc_admin_write_audit(
    'client_log_issue.set_status', 'client_log_issue', p_fingerprint,
    case when v_before.fingerprint is null then null else jsonb_build_object('status', v_before.status, 'note', v_before.note, 'defect_id', v_before.defect_id, 'resolved_in_version', v_before.resolved_in_version) end,
    jsonb_build_object('status', v_after.status, 'note', v_after.note, 'defect_id', v_after.defect_id, 'resolved_in_version', v_after.resolved_in_version)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_set_client_log_issue_status(p_fingerprint text, p_status text, p_note text, p_defect_id text, p_resolved_in_version text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_set_client_log_issue_status(p_fingerprint text, p_status text, p_note text, p_defect_id text, p_resolved_in_version text) TO authenticated;

comment on function public.fc_admin_set_client_log_issue_status(p_fingerprint text, p_status text, p_note text, p_defect_id text, p_resolved_in_version text) is '
domain: admin
primary_entity: client_log_issue
purpose: Set the triage status of a device-log issue with its note, defect id and fixed version; resolved stamps the time a later line counts as a regression from (logs.view); audited
reads: client_log_issues
writes: client_log_issues, admin_audit_logs
access: authenticated
sync_impact: none
';
