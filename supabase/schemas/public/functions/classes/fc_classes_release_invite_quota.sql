CREATE OR REPLACE FUNCTION public.fc_classes_release_invite_quota(p_actor uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  update public.invite_quota set sent = sent - 1, updated_at = now()
  where user_id = p_actor and day = (now() at time zone 'utc')::date and sent > 0
$$;

REVOKE ALL ON FUNCTION public.fc_classes_release_invite_quota(p_actor uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_release_invite_quota(p_actor uuid) TO service_role;

comment on function public.fc_classes_release_invite_quota(p_actor uuid) is '
domain: classes
primary_entity: invite_quota
purpose: Give back the place of an invite the mail service refused: a failed send does not use the limit (E37)
reads: none
writes: invite_quota
access: service_role
sync_impact: none
';
