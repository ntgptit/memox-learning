-- The permissions of the editor and teacher system roles are changed on the Roles page (owner 2026-12-15): fc_accounts_save_role accepts
-- those two codes, keeps their name and description, keeps teach.personal on teacher; super_admin and admin stay changed by migration only.
-- Rollback plan: re-run the body of fc_accounts_save_role in 20261213180300_create_fc_accounts_save_role.sql.

CREATE OR REPLACE FUNCTION public.fc_accounts_save_role(p_code text, p_name text, p_description text, p_permissions text[]) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_description text := btrim(coalesce(p_description, ''));
  v_permissions text[];
  v_before_permissions text[];
  v_role public.roles%rowtype;
  v_code text;
begin
  perform public.fc_accounts_assert_permission('roles.manage');
  if p_code in ('editor', 'teacher') then
    select r.name, r.description into v_name, v_description from public.roles r where r.code = p_code;
  end if;
  if char_length(v_name) not between 1 and 64 then
    raise exception 'a role name has 1 to 64 characters' using errcode = '22023';
  end if;
  if char_length(v_description) > 500 then
    raise exception 'a role description has at most 500 characters' using errcode = '22023';
  end if;
  select array_agg(distinct p order by p) into v_permissions from unnest(p_permissions) p;
  if v_permissions is null then
    raise exception 'a role holds at least one permission' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_permissions) p where p is null or not exists (select 1 from public.permissions pm where pm.code = p)) then
    raise exception 'unknown permission' using errcode = '22023';
  end if;
  if 'teach.personal' = any(v_permissions) and p_code is distinct from 'teacher' then
    raise exception 'teach.personal is given by the teacher role only' using errcode = '23514';
  end if;
  if p_code = 'teacher' and not ('teach.personal' = any(v_permissions)) then
    raise exception 'the teacher role keeps teach.personal' using errcode = '23514';
  end if;
  if exists (select 1 from unnest(v_permissions) p where p <> 'teach.personal' and not public.fc_accounts_check_permission(p)) then
    raise exception 'a role holds only permissions its author holds' using errcode = '42501';
  end if;
  if p_code is not null then
    select * into v_role from public.roles r where r.code = p_code for update;
    if not found then
      raise exception 'unknown role %', p_code using errcode = '22023';
    end if;
    if v_role.is_system and p_code not in ('editor', 'teacher') then
      raise exception 'super_admin and admin are changed by migration only' using errcode = '23514';
    end if;
    if not (select public.fc_accounts_check_role_covered(p_code)) then
      raise exception 'the role holds a permission the actor lacks' using errcode = '42501';
    end if;
  end if;
  if exists (select 1 from public.roles r where lower(r.name) = lower(v_name) and r.code is distinct from p_code) then
    raise exception 'another role has the name %', v_name using errcode = '23505';
  end if;

  if p_code is null then
    loop
      v_code := 'custom_' || substr(md5(gen_random_uuid()::text), 1, 8);
      exit when not exists (select 1 from public.roles r where r.code = v_code);
    end loop;
    insert into public.roles (code, name, description, is_system) values (v_code, v_name, v_description, false);
    insert into public.role_permissions (role_code, permission_code) select v_code, p from unnest(v_permissions) p;
    perform public.fc_admin_write_audit('role.created', 'role', v_code, null,
      jsonb_build_object('role', v_name, 'description', v_description, 'permissions', to_jsonb(v_permissions)));
    return v_code;
  end if;

  select array_agg(rp.permission_code order by rp.permission_code) into v_before_permissions
  from public.role_permissions rp where rp.role_code = p_code;
  if v_role.name = v_name and v_role.description = v_description and v_before_permissions is not distinct from v_permissions then
    return p_code;
  end if;
  if not v_role.is_system then
    update public.roles set name = v_name, description = v_description where code = p_code;
  end if;
  delete from public.role_permissions where role_code = p_code and permission_code <> all(v_permissions);
  insert into public.role_permissions (role_code, permission_code) select p_code, p from unnest(v_permissions) p on conflict do nothing;
  perform public.fc_admin_write_audit('role.updated', 'role', p_code,
    jsonb_build_object('role', v_role.name, 'description', v_role.description, 'permissions', to_jsonb(coalesce(v_before_permissions, '{}'::text[]))),
    jsonb_build_object('role', v_name, 'description', v_description, 'permissions', to_jsonb(v_permissions)));
  return p_code;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_save_role(p_code text, p_name text, p_description text, p_permissions text[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_save_role(p_code text, p_name text, p_description text, p_permissions text[]) TO authenticated;

comment on function public.fc_accounts_save_role(p_code text, p_name text, p_description text, p_permissions text[]) is '
domain: accounts
primary_entity: role
purpose: Create a custom role (p_code null; the code is made by the server) or change its name, description and permissions in one write (P5 5c); roles.manage, and the actor holds every admin permission of the new set and of the old one; teach.personal only on teacher; editor and teacher: only their permissions change (name and description stay, teacher keeps teach.personal; owner 2026-12-15), super_admin and admin refused; returns the role code
reads: permissions, roles, role_permissions
writes: roles, role_permissions, admin_audit_logs
access: authenticated
sync_impact: none
';

comment on table public.role_permissions is 'Permissions of each role. The rows of super_admin and admin are set by migration only; custom roles, editor and teacher get theirs from the admin site through fc_accounts_save_role (P5 5c; editor and teacher since 2026-12-15).';
