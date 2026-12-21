CREATE OR REPLACE FUNCTION public.fc_classes_attach_email_invites(p_user uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  -- Invites sent to an address that had no account belong to the account that now owns the address, once it is confirmed.
  update public.class_invites i set invitee_user_id = p_user, email_hash = null
  from auth.users u
  where u.id = p_user and u.email is not null and u.email_confirmed_at is not null
    and i.kind = 'email' and i.invitee_user_id is null and i.accepted_at is null and i.revoked_at is null
    and i.email_hash = public.fc_classes_hash_invite_email(u.email::text)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_attach_email_invites(p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_attach_email_invites(p_user uuid) is '
domain: classes
primary_entity: class_invite
purpose: Hand the pending invites of a confirmed e-mail address to the account that owns it (E14)
reads: auth.users
writes: class_invites
access: internal
sync_impact: none
';
