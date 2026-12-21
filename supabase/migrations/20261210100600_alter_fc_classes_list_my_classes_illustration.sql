-- Copy of supabase/schemas/public/functions/classes/fc_classes_list_my_classes.sql (WBS 24.N5, ADR 0009): a learner's classes carry illustration_key.
-- Rollback plan: replace it with the body of the earlier version.

CREATE OR REPLACE FUNCTION public.fc_classes_list_my_classes() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'teacher_name', coalesce(p.display_name, o.name), 'joined_at', m.joined_at, 'archived_at', c.archived_at,
      'show_student_list', c.show_student_list, 'illustration_key', c.illustration_key)
    order by m.joined_at desc), '[]'::jsonb)
  from public.class_members m
  join public.classes c on c.id = m.class_id
  left join public.user_profiles p on p.user_id = c.owner_user_id
  left join public.organizations o on o.id = c.owner_org_id
  where m.user_id = (select auth.uid()) and m.role = 'student' and m.left_at is null
$$;

REVOKE ALL ON FUNCTION public.fc_classes_list_my_classes() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_list_my_classes() TO authenticated;

comment on function public.fc_classes_list_my_classes() is '
domain: classes
primary_entity: my_classes
purpose: List my classes
reads: class_members, classes, user_profiles, organizations
writes: none
access: authenticated
sync_impact: none
';
