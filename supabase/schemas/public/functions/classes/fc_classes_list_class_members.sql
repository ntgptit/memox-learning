CREATE OR REPLACE FUNCTION public.fc_classes_list_class_members(p_class uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  if not public.fc_classes_check_class_teacher(p_class) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'display_name', p.display_name, 'joined_at', m.joined_at)
      order by lower(coalesce(p.display_name, '')), m.joined_at)
    from public.class_members m
    left join public.user_profiles p on p.user_id = m.user_id
    where m.class_id = p_class and m.role = 'student' and m.left_at is null
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_list_class_members(p_class uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_list_class_members(p_class uuid) TO authenticated;

comment on function public.fc_classes_list_class_members(p_class uuid) is '
domain: classes
primary_entity: class_members
purpose: List class members
reads: class_members, user_profiles
writes: none
access: authenticated
sync_impact: none
';
