-- Support chat tables join the publication PowerSync reads (docs/product/features/support-chat.md section 7.2; sync_config stream user_support).
-- Rollback plan: alter publication powersync drop table public.support_conversations, public.support_messages (after the sync config stops selecting them).
alter publication powersync add table public.support_conversations, public.support_messages;

-- The replication role only reads tables it was granted: give it the two new ones (the role is created by hand, never in a migration).
do $$
declare v_role name;
begin
  for v_role in select rolname from pg_roles where rolname like 'powersync%' and rolreplication loop
    execute format('grant select on public.support_conversations, public.support_messages to %I', v_role);
  end loop;
end;
$$;
