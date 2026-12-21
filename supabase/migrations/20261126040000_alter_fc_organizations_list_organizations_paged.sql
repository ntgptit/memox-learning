-- The organisations list as a server-paged table source (TASK-ADMIN-DATA-TABLE): a search (name or owner), a state filter (active, suspended, no
-- active owner), a whitelisted sort, limit and offset, and the total of the filtered set on every row. It used to return every organisation as one jsonb.
-- Definition: supabase/schemas/public/functions/organizations/fc_organizations_list_organizations.sql. The arguments and the result type change,
-- so the function is dropped and created again (one name, one signature).
-- Rollback plan: drop the function and create the previous one (the git history of the schema file above).
drop function if exists public.fc_organizations_list_organizations();

CREATE OR REPLACE FUNCTION public.fc_organizations_list_organizations(p_search text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_sort text DEFAULT 'name_asc'::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, name text, status text, created_at timestamp with time zone, member_count bigint, owners jsonb, has_active_owner boolean, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'name_asc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_admin_role();
  if v_sort not in ('name_asc', 'name_desc', 'members_asc', 'members_desc', 'created_asc', 'created_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_status is not null and p_status not in ('active', 'suspended', 'no_owner') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  return query
  with orgs as (
    select
      o.id, o.name, o.status, o.created_at,
      (select count(*) from public.org_members m where m.org_id = o.id) as member_count,
      (select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'email', u.email::text, 'display_name', p.display_name) order by u.email), '[]'::jsonb)
         from public.org_members m join auth.users u on u.id = m.user_id left join public.user_profiles p on p.user_id = m.user_id
         where m.org_id = o.id and m.role = 'owner') as owners,
      exists (select 1 from public.org_members m join auth.users u on u.id = m.user_id
               where m.org_id = o.id and m.role = 'owner' and (u.banned_until is null or u.banned_until < now())) as has_active_owner
    from public.organizations o
    where coalesce(p_search, '') = ''
       or o.name ilike v_like
       or exists (select 1 from public.org_members m join auth.users u on u.id = m.user_id left join public.user_profiles p on p.user_id = m.user_id
                   where m.org_id = o.id and m.role = 'owner' and (u.email ilike v_like or p.display_name ilike v_like))
  )
  select g.id, g.name, g.status, g.created_at, g.member_count, g.owners, g.has_active_owner, count(*) over () as total
  from orgs g
  -- The badge the screen shows: suspended first, then "no active owner", else active.
  where p_status is null
     or (p_status = 'suspended' and g.status = 'suspended')
     or (p_status = 'no_owner' and g.status = 'active' and not g.has_active_owner)
     or (p_status = 'active' and g.status = 'active' and g.has_active_owner)
  order by
    case when v_sort = 'name_desc' then lower(g.name) end desc,
    case when v_sort = 'members_asc' then g.member_count end asc,
    case when v_sort = 'members_desc' then g.member_count end desc,
    case when v_sort = 'created_asc' then g.created_at end asc,
    case when v_sort = 'created_desc' then g.created_at end desc,
    lower(g.name),
    g.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_list_organizations(p_search text, p_status text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_list_organizations(p_search text, p_status text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_organizations_list_organizations(p_search text, p_status text, p_sort text, p_limit integer, p_offset integer) is '
domain: organizations
primary_entity: organizations
purpose: List organizations a page at a time (search by name or owner, state filter, whitelisted sort), each row with the total of the filtered set
reads: org_members, auth.users, user_profiles, organizations
writes: none
access: authenticated
sync_impact: none
';
