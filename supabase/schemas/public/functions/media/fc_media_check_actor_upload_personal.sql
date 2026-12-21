CREATE OR REPLACE FUNCTION public.fc_media_check_actor_upload_personal(p_actor uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select p_actor is not null and (
    public.fc_accounts_check_actor_permission(p_actor, 'teach.personal')
    or exists (select 1 from public.exams where owner_user_id = p_actor)
    or exists (select 1 from public.question_groups where owner_user_id = p_actor)
  )
$$;

REVOKE ALL ON FUNCTION public.fc_media_check_actor_upload_personal(p_actor uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_media_check_actor_upload_personal(p_actor uuid) is '
domain: media
primary_entity: actor_upload_personal
purpose: Check actor upload personal
reads: user_roles, exams, question_groups
writes: none
access: internal
sync_impact: none
';
