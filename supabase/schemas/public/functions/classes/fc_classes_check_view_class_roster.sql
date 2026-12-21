CREATE OR REPLACE FUNCTION public.fc_classes_check_view_class_roster(p_class uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.fc_classes_check_class_teacher(p_class)
    or exists (
      select 1 from public.classes c
      join public.class_members m on m.class_id = c.id
      where c.id = p_class and c.show_student_list
        and m.user_id = (select auth.uid()) and m.role = 'student' and m.left_at is null
    )
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_view_class_roster(p_class uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_check_view_class_roster(p_class uuid) is '
domain: classes
primary_entity: view_class_roster
purpose: Check view class roster
reads: classes, class_members
writes: none
access: internal
sync_impact: none
';
