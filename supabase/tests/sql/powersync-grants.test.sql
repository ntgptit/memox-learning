-- The PowerSync replication role can read every table of the powersync publication, run by scripts/test-db.sh on a database with every
-- migration applied (the role is the powersync_test stand-in of support/stub-supabase.sql). A migration that adds a table to the
-- publication without granting SELECT to the powersync_* role fails here; on the real project replication would stop with
-- "permission denied for table <name>" (defect 2026-12-07-powersync-role-missing-select-on-story-tables).

begin;

do $$
declare
  v_missing text;
begin
  select string_agg(format('%I.%I', pt.schemaname, pt.tablename), ', ' order by pt.schemaname, pt.tablename)
  into v_missing
  from pg_publication_tables pt
  where pt.pubname = 'powersync'
    and not has_table_privilege('powersync_test', format('%I.%I', pt.schemaname, pt.tablename), 'SELECT');
  assert v_missing is null, 'publication tables the PowerSync role cannot read: ' || coalesce(v_missing, '');
end $$;

rollback;
select 'powersync-grants: ok' as result;
