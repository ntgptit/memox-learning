CREATE OR REPLACE FUNCTION public.fc_classes_check_class_teacher_of(p_user uuid, p_class uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class
      and (
        -- A personal class: its owner, or a teacher member who has not left.
        (c.owner_org_id is null and (
          c.owner_user_id = p_user
          or exists (select 1 from public.class_members m where m.class_id = c.id and m.user_id = p_user and m.role = 'teacher' and m.left_at is null)))
        -- An organisation's class: its owner, or a teacher member who is an active member of the organisation.
        or (c.owner_org_id is not null and (
          exists (select 1 from public.org_members o where o.org_id = c.owner_org_id and o.user_id = p_user and o.role = 'owner')
          or (exists (select 1 from public.class_members m where m.class_id = c.id and m.user_id = p_user and m.role = 'teacher' and m.left_at is null)
              and exists (select 1 from public.org_members o where o.org_id = c.owner_org_id and o.user_id = p_user and o.status = 'active'))))
      )
  )
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_class_teacher_of(p_user uuid, p_class uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_check_class_teacher_of(p_user uuid, p_class uuid) is '
domain: classes
primary_entity: class_teacher
purpose: Check that a given user teaches a class, for service-role callers that act for a verified user (EDU-ROLE-05)
reads: classes, class_members, org_members
writes: none
access: internal
sync_impact: none
';
