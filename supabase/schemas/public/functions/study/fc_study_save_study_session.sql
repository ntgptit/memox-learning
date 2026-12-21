CREATE OR REPLACE FUNCTION public.fc_study_save_study_session(p_id uuid, p_study_mode text, p_status text, p_state_schema_version integer, p_state jsonb, p_revision bigint, p_started_at timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  current_user_id uuid := auth.uid();
  stored public.study_sessions%rowtype;
begin
  if current_user_id is null then
    raise exception 'save_study_session requires an authenticated user' using errcode = '42501';
  end if;
  if p_id is null or p_revision is null or p_revision < 1 then
    raise exception 'id and a revision >= 1 are required' using errcode = '22023';
  end if;
  if p_status is null or p_status not in ('active', 'paused', 'completed') then
    raise exception 'invalid study session status: %', p_status using errcode = '22023';
  end if;
  if not public.fc_study_validate_study_session_state(p_study_mode, p_state_schema_version, p_state) then
    raise exception 'invalid study session state for mode % version %', p_study_mode, p_state_schema_version
      using errcode = '22023';
  end if;

  insert into public.study_sessions as s (
    id, owner_id, study_mode, status, state_schema_version, state, revision, started_at, completed_at
  )
  values (
    p_id,
    current_user_id,
    p_study_mode,
    p_status,
    p_state_schema_version,
    p_state,
    p_revision,
    coalesce(p_started_at, now()),
    case when p_status = 'completed' then greatest(now(), coalesce(p_started_at, now())) end
  )
  on conflict (id) do update set
    study_mode = excluded.study_mode,
    status = excluded.status,
    state_schema_version = excluded.state_schema_version,
    state = excluded.state,
    revision = excluded.revision,
    completed_at = case when excluded.status = 'completed' then greatest(now(), s.started_at) end
  where s.owner_id = current_user_id
    and s.status <> 'completed'
    and s.revision < excluded.revision;

  if found then
    return 'applied';
  end if;

  select * into stored from public.study_sessions where id = p_id;
  if stored.owner_id is distinct from current_user_id then
    raise exception 'study session % belongs to another user', p_id using errcode = '42501';
  end if;
  if stored.status = 'completed' then
    return 'completed';
  end if;
  return 'stale';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_study_save_study_session(p_id uuid, p_study_mode text, p_status text, p_state_schema_version integer, p_state jsonb, p_revision bigint, p_started_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_study_save_study_session(p_id uuid, p_study_mode text, p_status text, p_state_schema_version integer, p_state jsonb, p_revision bigint, p_started_at timestamp with time zone) TO authenticated;

comment on function public.fc_study_save_study_session(p_id uuid, p_study_mode text, p_status text, p_state_schema_version integer, p_state jsonb, p_revision bigint, p_started_at timestamp with time zone) is '
domain: study
primary_entity: study_session
purpose: Save study session
reads: study_sessions
writes: study_sessions
access: authenticated
sync_impact: study_sessions
';
