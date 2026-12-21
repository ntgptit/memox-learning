CREATE OR REPLACE FUNCTION public.fc_accounts_get_provider_avatar_service(p_actor uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(nullif(btrim(i.identity_data->>'avatar_url'), ''), nullif(btrim(i.identity_data->>'picture'), ''))
  from auth.identities i
  where i.user_id = p_actor
    and i.provider = 'google'
    and not exists (select 1 from public.user_avatars ua where ua.user_id = p_actor)
  order by i.id
  limit 1;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_provider_avatar_service(p_actor uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_get_provider_avatar_service(p_actor uuid) TO service_role;

comment on function public.fc_accounts_get_provider_avatar_service(p_actor uuid) is '
domain: accounts
primary_entity: provider_avatar
purpose: Google picture URL of a user who has no profile picture yet
reads: auth.identities, user_avatars
writes: none
access: service_role
sync_impact: none
';
