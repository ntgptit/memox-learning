CREATE OR REPLACE FUNCTION public.fc_exams_get_group_kind(p_skill text, p_media_id uuid, p_body text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select case
    when p_skill = 'listening' and p_media_id is not null then 'audio'
    when btrim(coalesce(p_body, '')) <> '' then 'passage'
    else 'none'
  end
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_group_kind(p_skill text, p_media_id uuid, p_body text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_group_kind(p_skill text, p_media_id uuid, p_body text) is '
domain: exams
primary_entity: group_kind
purpose: Get group kind
reads: none
writes: none
access: internal
sync_impact: none
';
