CREATE OR REPLACE FUNCTION private.fc_organizations_guard_org_members_keep_owner_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if old.role <> 'owner' or (tg_op = 'UPDATE' and new.role = 'owner' and new.org_id = old.org_id) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if exists (select 1 from public.organizations where id = old.org_id)
    and not exists (select 1 from public.org_members m where m.org_id = old.org_id and m.role = 'owner' and m.user_id <> old.user_id) then
    raise exception 'an organization keeps at least one owner: transfer it first' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_organizations_guard_org_members_keep_owner_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_organizations_guard_org_members_keep_owner_trigger() is '
domain: organizations
primary_entity: org_members_keep_owner
purpose: Trigger: guard org members keep owner
reads: organizations, org_members
writes: none
access: trigger
sync_impact: none
';
