CREATE OR REPLACE FUNCTION public.fc_classes_hash_invite_email(p_email text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select encode(sha256(convert_to('class-invite-email:' || lower(btrim(coalesce(p_email, ''))), 'UTF8')), 'hex')
$$;

REVOKE ALL ON FUNCTION public.fc_classes_hash_invite_email(p_email text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_hash_invite_email(p_email text) is '
domain: classes
primary_entity: invite_email_hash
purpose: Hash an e-mail so a pending invite never stores the address (E14)
reads: none
writes: none
access: internal
sync_impact: none
';
