CREATE OR REPLACE FUNCTION public.fc_accounts_get_my_capabilities() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with personal as (
    select 'personal'::text as scope_kind, null::uuid as scope_id, c as capability
    from unnest(array['class.create', 'exam.create']) c
    where public.fc_accounts_check_permission('teach.personal')
  ),
  teaching as (
    select 'class'::text, cl.id, c
    from public.classes cl
    cross join lateral unnest(
      case when public.fc_classes_check_manage_class(cl.id) then array['class.manage', 'class.members.manage', 'class.settings.update']
           else array['class.members.manage', 'class.settings.update'] end
    ) c
    where cl.archived_at is null and public.fc_classes_check_class_teacher(cl.id)
  ),
  organisation as (
    select 'organization'::text, m.org_id, 'class.create'::text
    from public.org_members m
    where m.user_id = (select auth.uid()) and public.fc_organizations_check_create_org_class(m.org_id)
  )
  select coalesce(jsonb_agg(jsonb_build_object('scope_kind', scope_kind, 'scope_id', scope_id, 'capability', capability)
    order by scope_kind desc, scope_id, capability), '[]'::jsonb)
  from (select * from personal union all select * from teaching union all select * from organisation) x
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_my_capabilities() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_get_my_capabilities() TO authenticated;

comment on function public.fc_accounts_get_my_capabilities() is '
domain: accounts
primary_entity: my_capabilities
purpose: Get my capabilities
reads: classes, org_members
writes: none
access: authenticated
sync_impact: none
';
