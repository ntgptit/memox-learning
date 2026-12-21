CREATE OR REPLACE FUNCTION public.fc_classes_hash_invite_token(p_token text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
$$;

REVOKE ALL ON FUNCTION public.fc_classes_hash_invite_token(p_token text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_hash_invite_token(p_token text) is '
domain: classes
primary_entity: invite_token
purpose: Hash invite token
reads: none
writes: none
access: internal
sync_impact: none
';
