CREATE OR REPLACE FUNCTION public.fc_media_complete_upload(p_actor uuid, p_id uuid, p_stored_mime text, p_stored_size bigint, p_sniffed_format text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_ticket public.media_uploads;
  v_rule public.media_type_rules;
  v_reason text;
begin
  perform public.fc_media_assert_media_ticket(p_actor, p_id);
  select * into v_ticket from public.media_uploads u where u.id = p_id for update;
  if v_ticket.status = 'completed' then
    return 'already_registered';
  end if;
  if v_ticket.status = 'failed' then
    return 'rejected:' || coalesce(v_ticket.failure, 'failed');
  end if;
  if now() > v_ticket.expires_at + interval '10 minutes' then
    update public.media_uploads set status = 'failed', failure = 'expired' where id = p_id;
    perform public.fc_media_release_media_reservation(p_id);
    return 'rejected:expired';
  end if;
  select * into v_rule from public.media_type_rules r where r.mime_type = v_ticket.mime_type;
  v_reason := case
    when p_stored_size is null or p_stored_size <= 0 then 'empty'
    when p_stored_size > v_rule.max_bytes or (v_ticket.purpose = 'avatar' and p_stored_size > 1048576) then 'too_large'
    when p_stored_size <> v_ticket.declared_size then 'size_mismatch'
    when p_stored_mime is distinct from v_ticket.mime_type then 'type_mismatch'
    when p_sniffed_format is distinct from v_rule.sniff_format then 'content_mismatch'
  end;
  if v_reason is not null then
    update public.media_uploads set status = 'failed', failure = v_reason where id = p_id;
    perform public.fc_media_release_media_reservation(p_id);
    return 'rejected:' || v_reason;
  end if;
  insert into public.media_assets (
    id, object_path, kind, mime_type, size_bytes, original_name, created_by, owner_user_id, purpose,
    module, context_entity_type, context_entity_id
  )
  values (
    v_ticket.id, v_ticket.final_key, v_rule.kind, v_ticket.mime_type, p_stored_size, v_ticket.original_name, p_actor, v_ticket.owner_user_id, v_ticket.purpose,
    v_ticket.module, v_ticket.context_entity_type, v_ticket.context_entity_id
  );
  if v_ticket.owner_user_id is not null and v_ticket.purpose is null then
    update public.media_quota_usage q set used_bytes = greatest(q.used_bytes + p_stored_size - v_ticket.reserved_bytes, 0), updated_at = now()
    where q.owner_user_id = v_ticket.owner_user_id;
  end if;
  update public.media_uploads set status = 'completed', reserved_bytes = 0 where id = p_id;
  if v_ticket.owner_user_id is null then
    perform public.fc_admin_write_audit_as(p_actor, 'content.media_added', 'media_asset', p_id::text, null,
      jsonb_build_object(
        'kind', v_rule.kind,
        'name', v_ticket.original_name,
        'module', v_ticket.module,
        'entity_type', v_ticket.context_entity_type,
        'entity_id', v_ticket.context_entity_id
      ));
  end if;
  return 'registered';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_complete_upload(p_actor uuid, p_id uuid, p_stored_mime text, p_stored_size bigint, p_sniffed_format text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_complete_upload(p_actor uuid, p_id uuid, p_stored_mime text, p_stored_size bigint, p_sniffed_format text) TO service_role;

comment on function public.fc_media_complete_upload(p_actor uuid, p_id uuid, p_stored_mime text, p_stored_size bigint, p_sniffed_format text) is '
domain: media
primary_entity: upload
purpose: Complete upload and persist module/entity context for system assets
reads: media_uploads, media_type_rules
writes: media_assets, media_uploads, media_quota_usage
access: service_role
sync_impact: none
';
