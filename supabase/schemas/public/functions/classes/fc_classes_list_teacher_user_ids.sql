CREATE OR REPLACE FUNCTION public.fc_classes_list_teacher_user_ids(p_class uuid) RETURNS SETOF uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select c.owner_user_id from public.classes c where c.id = p_class and c.owner_org_id is null and c.owner_user_id is not null
  union
  select m.user_id from public.class_members m join public.classes c on c.id = m.class_id
   where m.class_id = p_class and m.role = 'teacher' and m.left_at is null
     and (c.owner_org_id is null or exists (select 1 from public.org_members o where o.org_id = c.owner_org_id and o.user_id = m.user_id and o.status = 'active'))
  union
  select o.user_id from public.classes c join public.org_members o on o.org_id = c.owner_org_id and o.role = 'owner' where c.id = p_class
$$;

REVOKE ALL ON FUNCTION public.fc_classes_list_teacher_user_ids(p_class uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_list_teacher_user_ids(p_class uuid) is '
domain: classes
primary_entity: teacher_user_ids
purpose: List teacher user ids
reads: classes, class_members, org_members
writes: none
access: internal
sync_impact: none
';
