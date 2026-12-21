-- Routine naming gate: see .claude/skills/supabase-routine-conventions.
-- Run: supabase test db
begin;
select plan(4);

-- Routines owned by this project (exclude extension-owned ones).
create temp view project_routines as
select n.nspname as schema_name, p.proname as name, p.prokind, p.oid
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private')
  and not exists (
    select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e'
  );

select is_empty(
  $$ select schema_name || '.' || name from project_routines
     where name !~ '^(fc|sp)_[a-z]+_[a-z]+_[a-z0-9]+(_[a-z0-9]+)*$' $$,
  'every routine is named <fc|sp>_<domain>_<action>_<entity>[_qualifier]'
);

select is_empty(
  $$ select schema_name || '.' || name from project_routines
     where (name like 'fc\_%' and prokind <> 'f')
        or (name like 'sp\_%' and prokind <> 'p') $$,
  'fc_ routines are functions and sp_ routines are procedures'
);

select is_empty(
  $$ select schema_name || '.' || name from project_routines
     where obj_description(oid, 'pg_proc') is null $$,
  'every routine has a comment (metadata)'
);

select is_empty(
  $$ select schema_name || '.' || name from project_routines
     where obj_description(oid, 'pg_proc') is not null
       and (obj_description(oid, 'pg_proc') !~ 'domain:'
         or obj_description(oid, 'pg_proc') !~ 'primary_entity:'
         or obj_description(oid, 'pg_proc') !~ 'purpose:'
         or obj_description(oid, 'pg_proc') !~ 'reads:'
         or obj_description(oid, 'pg_proc') !~ 'writes:'
         or obj_description(oid, 'pg_proc') !~ 'access:'
         or obj_description(oid, 'pg_proc') !~ 'sync_impact:') $$,
  'every routine comment has all required metadata keys'
);

select * from finish();
rollback;
