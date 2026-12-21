-- Permissions and the permissions of each role (P5 5a-1, docs/plans/2026-12-12-admin-permissions-design.md section 6.1).
-- A role is a set of permissions; a gate asks for one permission, not for a role name. The catalogue of permissions changes only by migration.
-- Not synced to devices; no client reads or writes the tables (RLS on, no grants): fc_accounts_check_permission and later RPCs read them.
-- Rollback: drop table public.role_permissions; drop table public.permissions (the permission functions of 20261213130200 first).

create table public.permissions (
  code text not null,
  module text not null,
  super_only boolean not null default false,
  description text not null,
  created_at timestamp with time zone default now() not null,
  constraint permissions_pkey primary key (code),
  constraint permissions_code_check check (code ~ '^[a-z]+(\.[a-z_]+)+$'),
  constraint permissions_module_check check (module = split_part(code, '.', 1)),
  constraint permissions_description_check check (char_length(description) between 1 and 200)
);

create table public.role_permissions (
  role_code text not null,
  permission_code text not null,
  created_at timestamp with time zone default now() not null,
  constraint role_permissions_pkey primary key (role_code, permission_code),
  constraint role_permissions_role_code_fkey foreign key (role_code) references public.roles(code) on delete cascade,
  constraint role_permissions_permission_code_fkey foreign key (permission_code) references public.permissions(code) on delete restrict
);

create index idx_role_permissions__permission_code on public.role_permissions using btree (permission_code);

alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
revoke all on table public.permissions from public, anon, authenticated;
revoke all on table public.role_permissions from public, anon, authenticated;

comment on table public.permissions is 'Catalogue of system-wide permissions (module.action), changed only by migration (P5). super_only: only the super_admin role may hold it, never a custom role.';
comment on table public.role_permissions is 'Permissions of each role. The rows of the system roles (is_system) are set by migration only; custom roles get theirs from the admin site (P5 5c).';
