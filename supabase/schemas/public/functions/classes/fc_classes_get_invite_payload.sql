CREATE OR REPLACE FUNCTION public.fc_classes_get_invite_payload(p_invite public.class_invites) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select jsonb_build_object('id', p_invite.id, 'class_id', p_invite.class_id, 'expires_at', p_invite.expires_at, 'max_uses', p_invite.max_uses,
    'used_count', p_invite.used_count, 'revoked_at', p_invite.revoked_at, 'created_at', p_invite.created_at)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_invite_payload(p_invite public.class_invites) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_invite_payload(p_invite public.class_invites) is '
domain: classes
primary_entity: invite_payload
purpose: Get invite payload
reads: none
writes: none
access: internal
sync_impact: none
';
