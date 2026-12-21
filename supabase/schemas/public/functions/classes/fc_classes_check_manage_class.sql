CREATE OR REPLACE FUNCTION public.fc_classes_check_manage_class(p_class uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class
      and (c.owner_user_id = (select auth.uid())
        or (c.owner_org_id is not null and exists (
          select 1 from public.org_members o where o.org_id = c.owner_org_id and o.user_id = (select auth.uid()) and o.role = 'owner')))
  )
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_manage_class(p_class uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_check_manage_class(p_class uuid) TO authenticated;

comment on function public.fc_classes_check_manage_class(p_class uuid) is '
domain: classes
primary_entity: manage_class
purpose: Check manage class
reads: classes, org_members
writes: none
access: authenticated
sync_impact: none
';
