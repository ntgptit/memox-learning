CREATE OR REPLACE FUNCTION public.fc_classes_create_class_invite_link(p_class uuid, p_days integer DEFAULT 7, p_max_uses integer DEFAULT NULL::integer) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_invite public.class_invites;
begin
  perform public.fc_classes_get_class_for_write(p_class, 'teach');
  if p_days is null or p_days not between 1 and 30 then
    raise exception 'a link lasts 1 to 30 days' using errcode = '22023';
  end if;
  insert into public.class_invites (class_id, kind, token_hash, expires_at, max_uses, created_by)
  values (p_class, 'link', public.fc_classes_hash_invite_token(v_token), now() + make_interval(days => p_days), p_max_uses, (select auth.uid()))
  returning * into v_invite;
  return public.fc_classes_get_invite_payload(v_invite) || jsonb_build_object('token', v_token);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_create_class_invite_link(p_class uuid, p_days integer, p_max_uses integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_create_class_invite_link(p_class uuid, p_days integer, p_max_uses integer) TO authenticated;

comment on function public.fc_classes_create_class_invite_link(p_class uuid, p_days integer, p_max_uses integer) is '
domain: classes
primary_entity: class_invite_link
purpose: Create class invite link
reads: none
writes: none
access: authenticated
sync_impact: none
';
