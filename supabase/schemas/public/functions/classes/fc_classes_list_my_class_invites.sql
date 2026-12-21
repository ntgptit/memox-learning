CREATE OR REPLACE FUNCTION public.fc_classes_list_my_class_invites() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_classes_attach_email_invites(v_user);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', i.id, 'class_id', c.id, 'class_name', c.name, 'org_name', o.name,
      'invited_by', p.display_name, 'created_at', i.created_at, 'expires_at', i.expires_at) order by i.created_at desc, i.id)
    from public.class_invites i
    join public.classes c on c.id = i.class_id
    left join public.organizations o on o.id = c.owner_org_id
    left join public.user_profiles p on p.user_id = i.created_by
    where i.kind = 'email' and i.invitee_user_id = v_user and i.accepted_at is null and i.revoked_at is null
      and (i.expires_at is null or i.expires_at > now()) and c.archived_at is null and (c.owner_org_id is null or o.status = 'active')
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_list_my_class_invites() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_list_my_class_invites() TO authenticated;

comment on function public.fc_classes_list_my_class_invites() is '
domain: classes
primary_entity: class_invite
purpose: The pending e-mail invites of the signed-in person, after handing them the ones sent to their address before they signed up (E14)
reads: class_invites, classes, organizations, user_profiles, auth.users
writes: class_invites
access: authenticated
sync_impact: none
';
