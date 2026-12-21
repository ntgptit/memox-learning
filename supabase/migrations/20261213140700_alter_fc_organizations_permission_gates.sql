-- P5 5a-2: the gates of the organizations routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_organizations_create_organization, fc_organizations_get_org, fc_organizations_get_org_assignment_results, fc_organizations_list_organizations, fc_organizations_rename_organization, fc_organizations_set_org_status, fc_organizations_transfer_owner.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
CREATE OR REPLACE FUNCTION public.fc_organizations_create_organization(p_name text, p_owner uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
  if not exists (select 1 from auth.users where id = p_owner) then
    raise exception 'unknown owner' using errcode = '22023';
  end if;
  insert into public.organizations (name, created_by) values (btrim(p_name), (select auth.uid())) returning id into v_id;
  insert into public.org_members (org_id, user_id, role, library_view, library_create, library_edit, library_delete, class_create)
  values (v_id, p_owner, 'owner', true, true, true, true, true);
  perform public.fc_admin_write_audit('org.created', 'organization', v_id::text, null, jsonb_build_object('name', btrim(p_name), 'owner', p_owner));
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_create_organization(p_name text, p_owner uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_create_organization(p_name text, p_owner uuid) TO authenticated;

comment on function public.fc_organizations_create_organization(p_name text, p_owner uuid) is '
domain: organizations
primary_entity: organization
purpose: Create organization
reads: auth.users
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_organizations_get_org(p_org uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_org public.organizations;
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
  select * into v_org from public.organizations where id = p_org;
  if not found then
    raise exception 'unknown organization' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit('org.viewed', 'organization', p_org::text, null, jsonb_build_object('view', 'organization'));
  return jsonb_build_object(
    'organization', jsonb_build_object('id', v_org.id, 'name', v_org.name, 'status', v_org.status, 'created_at', v_org.created_at,
      'allow_copy_on_leave', v_org.allow_copy_on_leave),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'display_name', p.display_name, 'email', u.email::text, 'role', m.role,
          'status', m.status, 'joined_at', m.joined_at, 'class_create', m.class_create, 'library_view', m.library_view,
          'library_create', m.library_create, 'library_edit', m.library_edit, 'library_delete', m.library_delete)
        order by (m.role = 'owner') desc, p.display_name nulls last, m.joined_at)
      from public.org_members m join auth.users u on u.id = m.user_id left join public.user_profiles p on p.user_id = m.user_id
      where m.org_id = p_org), '[]'::jsonb),
    'classes', coalesce((
      select jsonb_agg(public.fc_classes_get_teacher_payload(c) || jsonb_build_object(
          'assignments', coalesce((select jsonb_agg(public.fc_classes_get_assignment_teacher_payload(a) order by a.created_at desc)
                                   from public.class_assignments a where a.class_id = c.id), '[]'::jsonb))
        order by c.archived_at nulls first, c.created_at desc)
      from public.classes c where c.owner_org_id = p_org), '[]'::jsonb),
    'exams', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'code', e.code, 'title', e.title, 'status', e.status, 'archived_at', e.archived_at,
          'updated_at', e.updated_at) order by e.updated_at desc)
      from public.exams e where e.owner_org_id = p_org), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_get_org(p_org uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_get_org(p_org uuid) TO authenticated;

comment on function public.fc_organizations_get_org(p_org uuid) is '
domain: organizations
primary_entity: org
purpose: Get org
reads: organizations, org_members, auth.users, user_profiles, class_assignments, classes, exams
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_organizations_get_org_assignment_results(p_assignment uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_org uuid;
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
  select c.owner_org_id into v_org
  from public.class_assignments a join public.classes c on c.id = a.class_id
  where a.id = p_assignment;
  if v_org is null then
    -- Unknown, or a personal class: not organisation data.
    raise exception 'not an assignment of an organization' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit('org.viewed', 'organization', v_org::text, null, jsonb_build_object('view', 'assignment_results', 'assignment', p_assignment));
  return public.fc_classes_get_assignment_results(p_assignment);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_get_org_assignment_results(p_assignment uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_get_org_assignment_results(p_assignment uuid) TO authenticated;

comment on function public.fc_organizations_get_org_assignment_results(p_assignment uuid) is '
domain: organizations
primary_entity: org_assignment_results
purpose: Get org assignment results
reads: class_assignments, classes
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_organizations_list_organizations(p_search text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_sort text DEFAULT 'name_asc'::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, name text, status text, created_at timestamp with time zone, member_count bigint, owners jsonb, has_active_owner boolean, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'name_asc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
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

CREATE OR REPLACE FUNCTION public.fc_organizations_rename_organization(p_org uuid, p_name text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_admin boolean := (select public.fc_accounts_check_permission('orgs.manage'));
  v_name text := btrim(coalesce(p_name, ''));
  v_old text;
begin
  -- The admin renames any organization; anyone else must be its owner (ORG-05, ADM-ORG-01).
  if not v_admin and public.fc_organizations_get_org_role(p_org) is distinct from 'owner' then
    raise exception 'admin or owner of the organization required' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 120 then
    raise exception 'the name is 1 to 120 characters' using errcode = '22023';
  end if;
  select o.name into v_old from public.organizations o where o.id = p_org for update;
  if not found then
    raise exception 'unknown organization' using errcode = '22023';
  end if;
  -- The owner writes only while the organization is active (E24); the admin also renames a suspended one.
  if not v_admin then
    perform public.fc_organizations_assert_org_active(p_org);
  end if;
  if v_old = v_name then
    return;
  end if;

  update public.organizations o set name = v_name, updated_at = now() where o.id = p_org;
  perform public.fc_admin_write_audit('org.renamed', 'organization', p_org::text, jsonb_build_object('name', v_old), jsonb_build_object('name', v_name));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_rename_organization(p_org uuid, p_name text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_rename_organization(p_org uuid, p_name text) TO authenticated;

comment on function public.fc_organizations_rename_organization(p_org uuid, p_name text) is '
domain: organizations
primary_entity: organization
purpose: Rename an organization: the admin any, the owner their own while it is active (ORG-05)
reads: organizations, org_members
writes: organizations, admin_audit_logs
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_organizations_set_org_status(p_org uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old text;
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
  select status into v_old from public.organizations where id = p_org for update;
  if not found then
    raise exception 'unknown organization' using errcode = '22023';
  end if;
  if p_status is null or p_status not in ('active', 'suspended') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  if v_old = p_status then
    return;
  end if;
  update public.organizations set status = p_status, updated_at = now() where id = p_org;
  perform public.fc_admin_write_audit('org.status_changed', 'organization', p_org::text, jsonb_build_object('status', v_old), jsonb_build_object('status', p_status));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_set_org_status(p_org uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_set_org_status(p_org uuid, p_status text) TO authenticated;

comment on function public.fc_organizations_set_org_status(p_org uuid, p_status text) is '
domain: organizations
primary_entity: org_status
purpose: Set org status
reads: organizations
writes: organizations
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_organizations_transfer_owner(p_org uuid, p_new_owner uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before jsonb;
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
  if not exists (select 1 from public.organizations where id = p_org) then
    raise exception 'unknown organization' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = p_new_owner) then
    raise exception 'unknown owner' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(m.user_id order by m.user_id), '[]'::jsonb) into v_before from public.org_members m where m.org_id = p_org and m.role = 'owner';
  insert into public.org_members (org_id, user_id, role, library_view, library_create, library_edit, library_delete, class_create, status, suspended_at, suspended_by)
  values (p_org, p_new_owner, 'owner', true, true, true, true, true, 'active', null, null)
  on conflict (org_id, user_id) do update
    set role = 'owner', library_view = true, library_create = true, library_edit = true, library_delete = true, class_create = true,
        status = 'active', suspended_at = null, suspended_by = null;
  update public.org_members set role = 'teacher' where org_id = p_org and role = 'owner' and user_id <> p_new_owner;
  perform public.fc_admin_write_audit('org.owner_transferred', 'organization', p_org::text, jsonb_build_object('owners', v_before), jsonb_build_object('owners', jsonb_build_array(p_new_owner)));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_transfer_owner(p_org uuid, p_new_owner uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_transfer_owner(p_org uuid, p_new_owner uuid) TO authenticated;

comment on function public.fc_organizations_transfer_owner(p_org uuid, p_new_owner uuid) is '
domain: organizations
primary_entity: owner
purpose: Transfer owner
reads: organizations, auth.users, org_members
writes: org_members
access: authenticated
sync_impact: none
';
