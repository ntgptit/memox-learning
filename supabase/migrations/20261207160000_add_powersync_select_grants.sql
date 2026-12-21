-- Let the PowerSync replication role read every table of the powersync publication (stories.md section 7).
-- The stories tables joined the publication without SELECT for that role, so replication failed with "permission denied for table stories"
-- (defect 2026-12-07-powersync-role-missing-select-on-story-tables). The role is created by PowerSync with a generated name
-- (powersync_<id>), different per project, so it is looked up here instead of named; a database without it (local tests) skips the grant.
-- Safe to re-run: re-granting an existing privilege changes nothing.
-- Rollback plan: revoke select on the listed tables from the powersync_* role (replication of those tables stops).
do $$
declare
  v_role name;
  v_table record;
begin
  for v_role in select r.rolname from pg_roles r where r.rolname like 'powersync\_%' loop
    for v_table in select pt.schemaname, pt.tablename from pg_publication_tables pt where pt.pubname = 'powersync' loop
      execute format('grant select on table %I.%I to %I', v_table.schemaname, v_table.tablename, v_role);
    end loop;
  end loop;
end;
$$;
