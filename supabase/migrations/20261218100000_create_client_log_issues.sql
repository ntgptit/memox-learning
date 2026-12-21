-- M39 (docs/plans/2026-12-18-device-log-monitoring.md): device logs grouped into issues by fingerprint, with a triage status per issue.

CREATE TABLE public.client_log_issues (
    fingerprint text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    note text,
    defect_id text,
    resolved_at timestamp with time zone,
    resolved_in_version text,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT client_log_issues_pkey PRIMARY KEY (fingerprint),
    CONSTRAINT client_log_issues_fingerprint_check CHECK ((fingerprint ~ '^[0-9a-f]{32}$'::text)),
    CONSTRAINT client_log_issues_status_check CHECK ((status = ANY (ARRAY['open'::text, 'acknowledged'::text, 'resolved'::text, 'ignored'::text]))),
    CONSTRAINT client_log_issues_note_check CHECK ((char_length(note) <= 1000)),
    CONSTRAINT client_log_issues_defect_id_check CHECK ((char_length(defect_id) <= 120)),
    CONSTRAINT client_log_issues_resolved_in_version_check CHECK ((char_length(resolved_in_version) <= 64)),
    CONSTRAINT client_log_issues_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX client_log_issues_updated_by_idx ON public.client_log_issues USING btree (updated_by);

ALTER TABLE public.client_log_issues ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.client_log_issues FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.client_log_issues IS 'Triage status of a device-log issue (a fingerprint of client_logs lines); read and written only through fc_admin_*_client_log_issue* routines.';

CREATE OR REPLACE FUNCTION public.fc_admin_get_client_log_fingerprint(p_logger text, p_message text, p_details text) RETURNS TABLE(fingerprint text, pattern text)
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  with parts as (
    select array[coalesce(p_message, ''), split_part(coalesce(p_details, ''), E'\n', 1)] as texts
  ),
  masked as (
    select array(
      select left(
        regexp_replace(
          regexp_replace(
            regexp_replace(
              regexp_replace(part, '"[^"\n]{0,200}"|''[^''\n]{0,200}''', '<s>', 'g'),
              '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '<id>', 'g'),
            '\m(?=[0-9a-fA-F]*[0-9])[0-9a-fA-F]{7,}\M', '<hex>', 'g'),
          '[0-9]+', '<n>', 'g'),
        300)
      from unnest(texts) with ordinality as t(part, position)
      order by position
    ) as texts
    from parts
  )
  select md5(line), line
  from masked, lateral (select coalesce(p_logger, '') || ' · ' || texts[1] || ' · ' || texts[2] as line) as l
$$;

REVOKE ALL ON FUNCTION public.fc_admin_get_client_log_fingerprint(p_logger text, p_message text, p_details text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_admin_get_client_log_fingerprint(p_logger text, p_message text, p_details text) is '
domain: admin
primary_entity: client_log_issue
purpose: Get the fingerprint of a device log line: its logger, message and first line of details with ids, hex, numbers and quoted parts masked
reads: none
writes: none
access: internal
sync_impact: none
';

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

