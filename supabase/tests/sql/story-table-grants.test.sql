-- The story tables give anon nothing and authenticated only the privileges their migrations name, run by scripts/test-db.sh on a
-- database with every migration applied: an explicit grant beyond them fails here. The stub has no Supabase default privileges (ALL to
-- anon and authenticated on new tables; older tests rely on their absence), so a missing REVOKE ALL is checked on the remote with the
-- same query (defect 2026-12-07-story-tables-kept-default-privileges).

begin;

do $$
declare
  v_extra text;
begin
  select string_agg(g.table_name || ' ' || g.grantee || ' ' || g.privilege_type, ', ' order by g.table_name, g.grantee, g.privilege_type)
  into v_extra
  from information_schema.role_table_grants g
  where g.table_schema = 'public'
    and (g.table_name = 'stories' or g.table_name like 'story\_%' or g.table_name like 'user\_story\_%')
    and g.grantee in ('anon', 'authenticated')
    and (g.grantee = 'anon' or g.privilege_type in ('DELETE', 'TRUNCATE', 'TRIGGER', 'REFERENCES'));
  assert v_extra is null, 'story tables with privileges beyond their migrations: ' || coalesce(v_extra, '');
end $$;

rollback;
select 'story-table-grants: ok' as result;
