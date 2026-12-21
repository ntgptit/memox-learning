-- The accounts list as a server-paged table source (explorations/admin-data-table): every row also carries the learner's profile
-- (native language, learning goal) so the row's edit dialog opens without a second read, and the sort whitelist gains email_desc and
-- name_desc so every sortable column can go both ways. Definition: supabase/schemas/public/functions/accounts/fc_accounts_list_users.sql.
-- The result type changes (two columns), so the function is dropped and created again; the arguments are unchanged.
-- Rollback plan: drop the function and create the previous one (the git history of the schema file above).
drop function if exists public.fc_accounts_list_users(text, text, text, integer, integer, text, timestamp with time zone, timestamp with time zone);

CREATE OR REPLACE FUNCTION public.fc_accounts_list_users(p_search text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_role text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_sort text DEFAULT 'created_desc'::text, p_created_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_created_to timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS TABLE(id uuid, email text, display_name text, native_language_id smallint, learning_goal text, created_at timestamp with time zone, last_sign_in_at timestamp with time zone, status text, roles text[], is_super_admin boolean, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'created_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not (select public.fc_accounts_check_admin()) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if v_sort not in ('created_desc', 'created_asc', 'last_sign_in_desc', 'last_sign_in_asc', 'email_asc', 'email_desc', 'name_asc', 'name_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  return query
  with accounts as (
    select
      u.id,
      u.email::text as email,
      p.display_name,
      p.native_language_id,
      p.learning_goal,
      u.created_at,
      u.last_sign_in_at,
      case
        when d.user_id is not null then 'deactivated'
        when u.email_confirmed_at is null then 'unconfirmed'
        else 'active'
      end as status,
      coalesce((select array_agg(r.role_code order by r.role_code) from public.user_roles r where r.user_id = u.id), '{}'::text[]) as roles,
      exists (select 1 from public.user_roles o where o.user_id = u.id and o.role_code = 'super_admin') as is_super_admin
    from auth.users u
    left join public.deactivated_accounts d on d.user_id = u.id
    left join public.user_profiles p on p.user_id = u.id
    where (coalesce(p_search, '') = '' or u.email ilike v_like or p.display_name ilike v_like)
      and (p_created_from is null or u.created_at >= p_created_from)
      and (p_created_to is null or u.created_at < p_created_to)
  )
  select a.id, a.email, a.display_name, a.native_language_id, a.learning_goal, a.created_at, a.last_sign_in_at, a.status, a.roles, a.is_super_admin, count(*) over () as total
  from accounts a
  where (p_status is null or a.status = p_status)
    and (p_role is null or p_role = any (a.roles))
  order by
    case when v_sort = 'created_asc' then a.created_at end asc,
    case when v_sort = 'last_sign_in_asc' then a.last_sign_in_at end asc nulls first,
    case when v_sort = 'last_sign_in_desc' then a.last_sign_in_at end desc nulls last,
    case when v_sort = 'email_asc' then lower(a.email) end asc,
    case when v_sort = 'email_desc' then lower(a.email) end desc,
    case when v_sort = 'name_asc' then lower(a.display_name) end asc nulls last,
    case when v_sort = 'name_desc' then lower(a.display_name) end desc nulls last,
    a.created_at desc,
    a.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_list_users(p_search text, p_status text, p_role text, p_limit integer, p_offset integer, p_sort text, p_created_from timestamp with time zone, p_created_to timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_list_users(p_search text, p_status text, p_role text, p_limit integer, p_offset integer, p_sort text, p_created_from timestamp with time zone, p_created_to timestamp with time zone) TO authenticated;

comment on function public.fc_accounts_list_users(p_search text, p_status text, p_role text, p_limit integer, p_offset integer, p_sort text, p_created_from timestamp with time zone, p_created_to timestamp with time zone) is '
domain: accounts
primary_entity: users
purpose: List users a page at a time (search, status, role, created range, whitelisted sort), each row with the total of the filtered set
reads: user_roles, auth.users, deactivated_accounts, user_profiles
writes: none
access: authenticated
sync_impact: none
';
