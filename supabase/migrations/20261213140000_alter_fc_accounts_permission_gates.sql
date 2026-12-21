-- P5 5a-2: the gates of the accounts routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_accounts_assert_manage_account, fc_accounts_check_admin_invite, fc_accounts_get_account_by_email, fc_accounts_get_my_capabilities, fc_accounts_get_user, fc_accounts_get_user_avatar, fc_accounts_grant_role, fc_accounts_grant_role_by_email, fc_accounts_list_role_holders, fc_accounts_list_roles, fc_accounts_list_users, fc_accounts_revoke_role.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
CREATE OR REPLACE FUNCTION public.fc_accounts_assert_manage_account(p_target uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('users.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = p_target) then
    raise exception 'unknown user' using errcode = '23503';
  end if;
  if p_target = (select auth.uid()) then
    raise exception 'an admin cannot manage their own account here' using errcode = '23514';
  end if;
  if exists (select 1 from public.user_roles where user_id = p_target and role_code = 'super_admin') then
    raise exception 'a super admin account cannot be changed here' using errcode = '23514';
  end if;
  if exists (select 1 from public.user_roles where user_id = p_target and role_code = 'admin') and not (select public.fc_accounts_check_permission('admins.manage')) then
    raise exception 'only a super admin can change an admin account' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_assert_manage_account(p_target uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_assert_manage_account(p_target uuid) is '
domain: accounts
primary_entity: manage_account
purpose: Assert manage account
reads: auth.users, user_roles
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_check_admin_invite(p_actor uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.fc_accounts_check_actor_permission(p_actor, 'users.manage') then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if (select count(*) from public.admin_audit_logs l where l.actor_id = p_actor and l.action = 'user.invited' and l.occurred_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many invitations in the last hour' using errcode = '53400';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_admin_invite(p_actor uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_admin_invite(p_actor uuid) TO service_role;

comment on function public.fc_accounts_check_admin_invite(p_actor uuid) is '
domain: accounts
primary_entity: admin_invite
purpose: Check admin invite
reads: user_roles, admin_audit_logs
writes: none
access: service_role
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_get_account_by_email(p_email text) RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid;
begin
  perform public.fc_accounts_assert_permission('users.view');
  select id into v_user from auth.users where lower(email::text) = lower(btrim(coalesce(p_email, '')));
  if v_user is null then
    raise exception 'no account with this e-mail' using errcode = '22023';
  end if;
  return v_user;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_account_by_email(p_email text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_get_account_by_email(p_email text) is '
domain: accounts
primary_entity: account_by_email
purpose: Get account by email
reads: auth.users
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_get_my_capabilities() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with personal as (
    select 'personal'::text as scope_kind, null::uuid as scope_id, c as capability
    from unnest(array['class.create', 'exam.create']) c
    where public.fc_accounts_check_permission('teach.personal')
  ),
  teaching as (
    select 'class'::text, cl.id, c
    from public.classes cl
    cross join lateral unnest(
      case when public.fc_classes_check_manage_class(cl.id) then array['class.manage', 'class.members.manage', 'class.settings.update']
           else array['class.members.manage', 'class.settings.update'] end
    ) c
    where cl.archived_at is null and public.fc_classes_check_class_teacher(cl.id)
  ),
  organisation as (
    select 'organization'::text, m.org_id, 'class.create'::text
    from public.org_members m
    where m.user_id = (select auth.uid()) and public.fc_organizations_check_create_org_class(m.org_id)
  )
  select coalesce(jsonb_agg(jsonb_build_object('scope_kind', scope_kind, 'scope_id', scope_id, 'capability', capability)
    order by scope_kind desc, scope_id, capability), '[]'::jsonb)
  from (select * from personal union all select * from teaching union all select * from organisation) x
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_my_capabilities() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_get_my_capabilities() TO authenticated;

comment on function public.fc_accounts_get_my_capabilities() is '
domain: accounts
primary_entity: my_capabilities
purpose: Get my capabilities
reads: classes, org_members
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_get_user(p_user uuid) RETURNS TABLE(id uuid, email text, display_name text, native_language_id smallint, learning_goal text, created_at timestamp with time zone, last_sign_in_at timestamp with time zone, status text, roles text[], is_super_admin boolean, deactivated_at timestamp with time zone, deactivation_reason text, deck_count bigint, card_count bigint, session_count bigint, last_study_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('users.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query
  select
    u.id,
    u.email::text,
    p.display_name,
    p.native_language_id,
    p.learning_goal,
    u.created_at,
    u.last_sign_in_at,
    case
      when d.user_id is not null then 'deactivated'
      when u.email_confirmed_at is null then 'unconfirmed'
      else 'active'
    end,
    coalesce((select array_agg(r.role_code order by r.role_code) from public.user_roles r where r.user_id = u.id), '{}'::text[]),
    exists (select 1 from public.user_roles o where o.user_id = u.id and o.role_code = 'super_admin'),
    d.deactivated_at,
    d.reason,
    (select count(*) from public.decks x where x.owner_id = u.id),
    (select count(*) from public.cards x where x.owner_id = u.id),
    (select count(*) from public.study_sessions x where x.owner_id = u.id),
    (select max(x.started_at) from public.study_sessions x where x.owner_id = u.id)
  from auth.users u
  left join public.deactivated_accounts d on d.user_id = u.id
  left join public.user_profiles p on p.user_id = u.id
  where u.id = p_user;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_user(p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_get_user(p_user uuid) TO authenticated;

comment on function public.fc_accounts_get_user(p_user uuid) is '
domain: accounts
primary_entity: user
purpose: Get user
reads: user_roles, decks, cards, study_sessions, auth.users, deactivated_accounts, user_profiles
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_get_user_avatar(p_user uuid) RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('users.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return (select ua.asset_id from public.user_avatars ua where ua.user_id = p_user);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_user_avatar(p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_get_user_avatar(p_user uuid) TO authenticated;

comment on function public.fc_accounts_get_user_avatar(p_user uuid) is '
domain: accounts
primary_entity: user_avatar
purpose: Get user avatar
reads: user_avatars
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_grant_role(p_user uuid, p_role text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('roles.assign')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_role = 'super_admin' then
    raise exception 'the super admin role is given in SQL, not here' using errcode = '23514';
  end if;
  if p_role = 'admin' and not (select public.fc_accounts_check_permission('admins.manage')) then
    raise exception 'only a super admin can grant the admin role' using errcode = '42501';
  end if;
  if not exists (select 1 from public.roles where code = p_role) then
    raise exception 'unknown role %', p_role using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'unknown user' using errcode = '23503';
  end if;
  insert into public.user_roles (user_id, role_code, granted_by)
  values (p_user, p_role, (select auth.uid()))
  on conflict do nothing;
  if not found then
    return;
  end if;
  perform public.fc_admin_write_audit('role.granted', 'user', p_user::text, null, jsonb_build_object('role', p_role));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_grant_role(p_user uuid, p_role text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_grant_role(p_user uuid, p_role text) TO authenticated;

comment on function public.fc_accounts_grant_role(p_user uuid, p_role text) is '
domain: accounts
primary_entity: role
purpose: Grant role
reads: roles, auth.users
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_grant_role_by_email(p_email text, p_role text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid;
begin
  if not (select public.fc_accounts_check_permission('roles.assign')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(coalesce(p_email, '')));
  if v_user is null then
    raise exception 'unknown user' using errcode = '23503';
  end if;
  perform public.fc_accounts_grant_role(v_user, p_role);
  return v_user;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_grant_role_by_email(p_email text, p_role text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_grant_role_by_email(p_email text, p_role text) TO authenticated;

comment on function public.fc_accounts_grant_role_by_email(p_email text, p_role text) is '
domain: accounts
primary_entity: role_by_email
purpose: Grant role by email
reads: auth.users
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_list_role_holders(p_role text, p_search text DEFAULT NULL::text, p_sort text DEFAULT 'granted_desc'::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS TABLE(user_id uuid, email text, display_name text, granted_at timestamp with time zone, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'granted_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not (select public.fc_accounts_check_permission('users.view')) then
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

CREATE OR REPLACE FUNCTION public.fc_accounts_list_roles() RETURNS TABLE(code text, name text, description text, is_system boolean, holder_count bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('users.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query
  select r.code, r.name, r.description, r.is_system, (select count(*) from public.user_roles ur where ur.role_code = r.code)
  from public.roles r
  order by case r.code when 'super_admin' then 0 when 'admin' then 1 when 'editor' then 2 when 'teacher' then 3 else 4 end, r.code;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_list_roles() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_list_roles() TO authenticated;

comment on function public.fc_accounts_list_roles() is '
domain: accounts
primary_entity: roles
purpose: List roles
reads: user_roles, roles
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_list_users(p_search text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_role text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_sort text DEFAULT 'created_desc'::text, p_created_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_created_to timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS TABLE(id uuid, email text, display_name text, native_language_id smallint, learning_goal text, created_at timestamp with time zone, last_sign_in_at timestamp with time zone, status text, roles text[], is_super_admin boolean, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'created_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not (select public.fc_accounts_check_permission('users.view')) then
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

CREATE OR REPLACE FUNCTION public.fc_accounts_revoke_role(p_user uuid, p_role text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('roles.assign')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_role = 'super_admin' then
    raise exception 'the super admin role is not revoked here' using errcode = '23514';
  end if;
  if p_role = 'admin' then
    if not (select public.fc_accounts_check_permission('admins.manage')) then
      raise exception 'only a super admin can revoke the admin role' using errcode = '42501';
    end if;
    if p_user = (select auth.uid()) then
      raise exception 'an admin cannot revoke their own admin role' using errcode = '23514';
    end if;
    if exists (select 1 from public.user_roles where user_id = p_user and role_code = 'super_admin') then
      raise exception 'the admin role of a super admin cannot be revoked' using errcode = '23514';
    end if;
  end if;
  delete from public.user_roles where user_id = p_user and role_code = p_role;
  if not found then
    return;
  end if;
  perform public.fc_admin_write_audit('role.revoked', 'user', p_user::text, jsonb_build_object('role', p_role), null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_revoke_role(p_user uuid, p_role text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_revoke_role(p_user uuid, p_role text) TO authenticated;

comment on function public.fc_accounts_revoke_role(p_user uuid, p_role text) is '
domain: accounts
primary_entity: role
purpose: Revoke role
reads: user_roles
writes: user_roles
access: authenticated
sync_impact: none
';
