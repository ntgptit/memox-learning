CREATE OR REPLACE FUNCTION public.fc_classes_find_invitee_by_email(p_email text) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select u.id from auth.users u where lower(u.email::text) = lower(btrim(coalesce(p_email, ''))) limit 1
$$;

REVOKE ALL ON FUNCTION public.fc_classes_find_invitee_by_email(p_email text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_find_invitee_by_email(p_email text) TO service_role;

comment on function public.fc_classes_find_invitee_by_email(p_email text) is '
domain: classes
primary_entity: class_invite
purpose: The account that owns an e-mail, or null, for the class-invite Edge Function (E14, E20); never exposed to a signed-in user
reads: auth.users
writes: none
access: service_role
sync_impact: none
';
