-- The audit log as a server-paged table source (explorations/admin-data-table): the list answers a search (actor e-mail or target id),
-- a whitelisted sort and the total of the filtered set on every row. Definition: supabase/schemas/public/functions/admin/fc_admin_list_audit_logs.sql.
-- The arguments and the result type change, so the function is dropped and created again (one name, one signature); the log table is untouched.
-- Rollback plan: drop the function and create the previous one (the git history of the schema file above).
drop function if exists public.fc_admin_list_audit_logs(uuid, text, text, text, timestamp with time zone, timestamp with time zone, integer, integer);

CREATE OR REPLACE FUNCTION public.fc_admin_list_audit_logs(p_actor uuid DEFAULT NULL::uuid, p_action text DEFAULT NULL::text, p_target_type text DEFAULT NULL::text, p_target_id text DEFAULT NULL::text, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone, p_search text DEFAULT NULL::text, p_sort text DEFAULT 'occurred_desc'::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS TABLE(id bigint, occurred_at timestamp with time zone, actor_id uuid, actor_email text, action text, target_type text, target_id text, before jsonb, after jsonb, reason text, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'occurred_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not (select public.fc_accounts_check_admin()) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if v_sort not in ('occurred_desc', 'occurred_asc', 'actor_asc', 'actor_desc', 'action_asc', 'action_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  return query
  select l.id, l.occurred_at, l.actor_id, u.email::text, l.action, l.target_type, l.target_id, l.before, l.after, l.reason, count(*) over () as total
  from public.admin_audit_logs l
  left join auth.users u on u.id = l.actor_id
  where (p_actor is null or l.actor_id = p_actor)
    and (p_action is null or l.action = p_action)
    and (p_target_type is null or l.target_type = p_target_type)
    and (p_target_id is null or l.target_id = p_target_id)
    and (p_from is null or l.occurred_at >= p_from)
    and (p_to is null or l.occurred_at < p_to)
    and (coalesce(p_search, '') = '' or u.email ilike v_like or l.target_id ilike v_like)
  order by
    case when v_sort = 'occurred_asc' then l.occurred_at end asc,
    case when v_sort = 'occurred_asc' then l.id end asc,
    case when v_sort = 'actor_asc' then lower(u.email) end asc nulls last,
    case when v_sort = 'actor_desc' then lower(u.email) end desc nulls last,
    case when v_sort = 'action_asc' then l.action end asc,
    case when v_sort = 'action_desc' then l.action end desc,
    l.occurred_at desc,
    l.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_list_audit_logs(p_actor uuid, p_action text, p_target_type text, p_target_id text, p_from timestamp with time zone, p_to timestamp with time zone, p_search text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_list_audit_logs(p_actor uuid, p_action text, p_target_type text, p_target_id text, p_from timestamp with time zone, p_to timestamp with time zone, p_search text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_admin_list_audit_logs(p_actor uuid, p_action text, p_target_type text, p_target_id text, p_from timestamp with time zone, p_to timestamp with time zone, p_search text, p_sort text, p_limit integer, p_offset integer) is '
domain: admin
primary_entity: audit_logs
purpose: List audit logs a page at a time (filters, search by actor e-mail or target id, whitelisted sort), each row with the total of the filtered set
reads: admin_audit_logs, auth.users
writes: none
access: authenticated
sync_impact: none
';
