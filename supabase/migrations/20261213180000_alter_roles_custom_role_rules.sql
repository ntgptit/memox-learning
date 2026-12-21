-- Custom roles (P5 5c, docs/plans/2026-12-12-admin-permissions-design.md section 13): the server makes their code, custom_ and 8 hex characters,
-- so the code may hold digits; names are unique without regard to case, so two roles never read the same on the Roles page.
-- Rollback: drop index public.roles_lower_name_key; restore roles_code_check to '^[a-z][a-z_]{1,31}$' (after deleting the custom roles).

alter table public.roles drop constraint roles_code_check;
alter table public.roles add constraint roles_code_check check (code ~ '^[a-z][a-z0-9_]{1,31}$');
create unique index roles_lower_name_key on public.roles using btree (lower(name));

comment on table public.permissions is 'Catalogue of system-wide permissions (module.action), changed only by migration (P5). super_only: among the system roles only super_admin holds it; a custom role may hold it when its author does (design section 12, Q3).';
