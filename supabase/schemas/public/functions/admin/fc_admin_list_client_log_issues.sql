CREATE OR REPLACE FUNCTION public.fc_admin_list_client_log_issues(p_from timestamp with time zone, p_envs text[] DEFAULT NULL::text[], p_automated boolean DEFAULT false, p_levels text[] DEFAULT ARRAY['warn'::text, 'error'::text]) RETURNS TABLE(fingerprint text, pattern text, logger text, level text, sample_message text, sample_details text, lines bigint, sessions bigint, owners bigint, devices bigint, first_seen timestamp with time zone, last_seen timestamp with time zone, app_versions text[], envs text[], daily bigint[], is_new boolean, is_regressed boolean, status text, defect_id text, note text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('logs.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query select * from public.fc_admin_aggregate_client_log_issues(p_from, p_envs, p_automated, p_levels);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_list_client_log_issues(p_from timestamp with time zone, p_envs text[], p_automated boolean, p_levels text[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_list_client_log_issues(p_from timestamp with time zone, p_envs text[], p_automated boolean, p_levels text[]) TO authenticated;

comment on function public.fc_admin_list_client_log_issues(p_from timestamp with time zone, p_envs text[], p_automated boolean, p_levels text[]) is '
domain: admin
primary_entity: client_log_issue
purpose: List the issues of device logs since p_from for the admin log page, regressed and new first (logs.view)
reads: client_logs, client_log_issues
writes: none
access: authenticated
sync_impact: none
';
