CREATE OR REPLACE FUNCTION public.fc_admin_aggregate_client_log_issues(p_from timestamp with time zone, p_envs text[] DEFAULT NULL::text[], p_automated boolean DEFAULT false, p_levels text[] DEFAULT ARRAY['warn'::text, 'error'::text]) RETURNS TABLE(fingerprint text, pattern text, logger text, level text, sample_message text, sample_details text, lines bigint, sessions bigint, owners bigint, devices bigint, first_seen timestamp with time zone, last_seen timestamp with time zone, app_versions text[], envs text[], daily bigint[], is_new boolean, is_regressed boolean, status text, defect_id text, note text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with sourced as (
    select l.*,
      coalesce(l.context ->> 'env', case when l.app_version = 'dev' then 'local' else 'production' end) as env,
      coalesce(l.context ->> 'automated', 'false') = 'true' as automated
    from public.client_logs l
    where p_levels is null or l.level = any (p_levels)
  ),
  chosen as (
    select s.*, f.fingerprint, f.pattern
    from sourced s
    cross join lateral public.fc_admin_get_client_log_fingerprint(s.logger, s.message, s.details) f
    where (p_envs is null or s.env = any (p_envs))
      and (p_automated is null or s.automated = p_automated)
  ),
  today as (
    select date_trunc('day', now(), 'UTC') as day_start
  ),
  grouped as (
    select c.fingerprint,
      min(c.pattern) as pattern,
      min(c.logger) as logger,
      case when bool_or(c.level = 'error') then 'error' when bool_or(c.level = 'warn') then 'warn' else 'info' end as level,
      (array_agg(c.message order by c.received_at desc))[1] as sample_message,
      (array_agg(c.details order by c.received_at desc))[1] as sample_details,
      count(*) filter (where c.received_at >= p_from) as lines,
      count(distinct c.session_id) filter (where c.received_at >= p_from) as sessions,
      count(distinct c.owner_id) filter (where c.received_at >= p_from) as owners,
      count(distinct c.device_id) filter (where c.received_at >= p_from) as devices,
      min(c.received_at) as first_seen,
      max(c.received_at) as last_seen,
      array_agg(distinct c.app_version order by c.app_version) filter (where c.received_at >= p_from and c.app_version is not null) as app_versions,
      array_agg(distinct c.env order by c.env) filter (where c.received_at >= p_from) as envs,
      array[
        count(*) filter (where c.received_at >= t.day_start - interval '6 days' and c.received_at < t.day_start - interval '5 days'),
        count(*) filter (where c.received_at >= t.day_start - interval '5 days' and c.received_at < t.day_start - interval '4 days'),
        count(*) filter (where c.received_at >= t.day_start - interval '4 days' and c.received_at < t.day_start - interval '3 days'),
        count(*) filter (where c.received_at >= t.day_start - interval '3 days' and c.received_at < t.day_start - interval '2 days'),
        count(*) filter (where c.received_at >= t.day_start - interval '2 days' and c.received_at < t.day_start - interval '1 day'),
        count(*) filter (where c.received_at >= t.day_start - interval '1 day' and c.received_at < t.day_start),
        count(*) filter (where c.received_at >= t.day_start)
      ] as daily
    from chosen c
    cross join today t
    group by c.fingerprint
    having count(*) filter (where c.received_at >= p_from) > 0
  )
  select g.fingerprint, g.pattern, g.logger, g.level, g.sample_message, g.sample_details,
    g.lines, g.sessions, g.owners, g.devices, g.first_seen, g.last_seen, g.app_versions, g.envs, g.daily,
    g.first_seen >= p_from as is_new,
    coalesce(i.status = 'resolved' and g.last_seen > i.resolved_at, false) as is_regressed,
    coalesce(i.status, 'open') as status, i.defect_id, i.note
  from grouped g
  left join public.client_log_issues i on i.fingerprint = g.fingerprint
  order by is_regressed desc, is_new desc, g.sessions desc, g.last_seen desc
$$;

REVOKE ALL ON FUNCTION public.fc_admin_aggregate_client_log_issues(p_from timestamp with time zone, p_envs text[], p_automated boolean, p_levels text[]) FROM PUBLIC, anon, authenticated;

comment on function public.fc_admin_aggregate_client_log_issues(p_from timestamp with time zone, p_envs text[], p_automated boolean, p_levels text[]) is '
domain: admin
primary_entity: client_log_issue
purpose: Aggregate device log lines since p_from into issues by fingerprint, by build env and automated runs, with a week of daily counts, new and regressed flags and the triage status; for the daily triage as postgres and for fc_admin_list_client_log_issues
reads: client_logs, client_log_issues
writes: none
access: internal
sync_impact: none
';
