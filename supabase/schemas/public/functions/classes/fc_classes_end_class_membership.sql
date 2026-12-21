CREATE OR REPLACE FUNCTION public.fc_classes_end_class_membership(p_class uuid, p_user uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  update public.class_members set left_at = now() where class_id = p_class and user_id = p_user and role = 'student' and left_at is null;
  if not found then
    raise exception 'not a student of this class' using errcode = 'P0002';
  end if;
  update public.class_member_periods set left_at = now() where class_id = p_class and user_id = p_user and left_at is null;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_end_class_membership(p_class uuid, p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_end_class_membership(p_class uuid, p_user uuid) is '
domain: classes
primary_entity: class_membership
purpose: End class membership
reads: none
writes: class_members, class_member_periods
access: internal
sync_impact: none
';
