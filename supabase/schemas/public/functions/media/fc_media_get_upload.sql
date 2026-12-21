CREATE OR REPLACE FUNCTION public.fc_media_get_upload(p_actor uuid, p_id uuid) RETURNS TABLE(status text, upload_key text, final_key text, mime_type text, declared_size bigint, failure text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_ticket public.media_uploads;
begin
  perform public.fc_media_assert_media_ticket(p_actor, p_id);
  select * into v_ticket from public.media_uploads u where u.id = p_id;
  return query select v_ticket.status, v_ticket.upload_key, v_ticket.final_key, v_ticket.mime_type, v_ticket.declared_size, v_ticket.failure;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_get_upload(p_actor uuid, p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_get_upload(p_actor uuid, p_id uuid) TO service_role;

comment on function public.fc_media_get_upload(p_actor uuid, p_id uuid) is '
domain: media
primary_entity: upload
purpose: Get upload
reads: media_uploads
writes: none
access: service_role
sync_impact: none
';
