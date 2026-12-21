-- The role holders list as a server-paged table source (TASK-ADMIN-DATA-TABLE): a search (e-mail or name) and a whitelisted sort next to limit and offset;
-- the total of the filtered set was already on every row. Definition: supabase/schemas/public/functions/accounts/fc_accounts_list_role_holders.sql.
-- The arguments change, so the function is dropped and created again (one name, one signature).
-- Rollback plan: drop the function and create the previous one (the git history of the schema file above).
drop function if exists public.fc_accounts_list_role_holders(text, integer, integer);

CREATE OR REPLACE FUNCTION public.fc_accounts_list_role_holders(p_role text, p_search text DEFAULT NULL::text, p_sort text DEFAULT 'granted_desc'::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS TABLE(user_id uuid, email text, display_name text, granted_at timestamp with time zone, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'granted_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not (select public.fc_accounts_check_admin()) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if v_sort not in ('granted_desc', 'granted_asc', 'email_asc', 'email_desc', 'name_asc', 'name_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  return query
  select ur.user_id, u.email::text, p.display_name, ur.granted_at, count(*) over ()
  from public.user_roles ur
  join auth.users u on u.id = ur.user_id
  left join public.user_profiles p on p.user_id = ur.user_id
  where ur.role_code = p_role
    and (coalesce(p_search, '') = '' or u.email ilike v_like or p.display_name ilike v_like)
  order by
    case when v_sort = 'granted_asc' then ur.granted_at end asc,
    case when v_sort = 'email_asc' then lower(u.email) end asc,
    case when v_sort = 'email_desc' then lower(u.email) end desc,
    case when v_sort = 'name_asc' then lower(p.display_name) end asc nulls last,
    case when v_sort = 'name_desc' then lower(p.display_name) end desc nulls last,
    ur.granted_at desc,
    ur.user_id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_list_role_holders(p_role text, p_search text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_list_role_holders(p_role text, p_search text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_accounts_list_role_holders(p_role text, p_search text, p_sort text, p_limit integer, p_offset integer) is '
domain: accounts
primary_entity: role_holders
purpose: List the holders of a role a page at a time (search by e-mail or name, whitelisted sort), each row with the total of the filtered set
reads: user_roles, auth.users, user_profiles
writes: none
access: authenticated
sync_impact: none
';
