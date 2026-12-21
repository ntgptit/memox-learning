-- Q1 (design section 12): admins create, edit and delete custom roles too, so roles.manage is no longer super only and the admin role holds it.
-- Rollback: delete from public.role_permissions where role_code = 'admin' and permission_code = 'roles.manage'; update public.permissions set super_only = true where code = 'roles.manage'.

update public.permissions
set super_only = false, description = 'Create, edit and delete custom roles holding only permissions the actor holds'
where code = 'roles.manage';

insert into public.role_permissions (role_code, permission_code) values ('admin', 'roles.manage')
on conflict do nothing;
