CREATE OR REPLACE FUNCTION public.fc_classes_assert_invite_class(p_actor uuid, p_class uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
begin
  select * into v_class from public.classes c where c.id = p_class;
  if not found or not public.fc_classes_check_class_teacher_of(p_actor, p_class) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  if v_class.archived_at is not null then
    raise exception 'the class is archived' using errcode = '23514';
  end if;
  if v_class.owner_org_id is not null then
    perform public.fc_organizations_assert_org_active(v_class.owner_org_id);
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_assert_invite_class(p_actor uuid, p_class uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_assert_invite_class(p_actor uuid, p_class uuid) is '
domain: classes
primary_entity: class_invite
purpose: Refuse an e-mail invite unless the actor teaches an open class of an active organization (E14, E24)
reads: classes, class_members, org_members, organizations
writes: none
access: internal
sync_impact: none
';
