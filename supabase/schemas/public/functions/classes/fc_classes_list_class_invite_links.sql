CREATE OR REPLACE FUNCTION public.fc_classes_list_class_invite_links(p_class uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  if not public.fc_classes_check_class_teacher(p_class) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(public.fc_classes_get_invite_payload(i) order by i.created_at desc, i.id)
    from public.class_invites i where i.class_id = p_class and i.kind = 'link'
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_list_class_invite_links(p_class uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_list_class_invite_links(p_class uuid) TO authenticated;

comment on function public.fc_classes_list_class_invite_links(p_class uuid) is '
domain: classes
primary_entity: class_invite_links
purpose: List class invite links
reads: class_invites
writes: none
access: authenticated
sync_impact: none
';
