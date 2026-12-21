CREATE OR REPLACE FUNCTION public.fc_media_check_actor_editor(p_actor uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.fc_accounts_check_actor_permission(p_actor, 'media.manage')
$$;

REVOKE ALL ON FUNCTION public.fc_media_check_actor_editor(p_actor uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_check_actor_editor(p_actor uuid) TO service_role;

comment on function public.fc_media_check_actor_editor(p_actor uuid) is '
domain: media
primary_entity: actor_editor
purpose: Check actor editor
reads: user_roles
writes: none
access: service_role
sync_impact: none
';
