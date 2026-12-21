CREATE OR REPLACE FUNCTION public.fc_classes_list_my_teaching_classes() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(public.fc_classes_get_teacher_payload(c) order by c.archived_at nulls first, c.created_at desc), '[]'::jsonb)
  from public.classes c
  where public.fc_classes_check_class_teacher(c.id)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_list_my_teaching_classes() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_list_my_teaching_classes() TO authenticated;

comment on function public.fc_classes_list_my_teaching_classes() is '
domain: classes
primary_entity: my_teaching_classes
purpose: List my teaching classes
reads: classes
writes: none
access: authenticated
sync_impact: none
';
