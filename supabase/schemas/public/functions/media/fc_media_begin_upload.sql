CREATE OR REPLACE FUNCTION public.fc_media_begin_upload(
  p_actor uuid,
  p_id uuid,
  p_mime text,
  p_size bigint,
  p_name text,
  p_ttl_seconds integer DEFAULT 300,
  p_space text DEFAULT 'system'::text,
  p_module text DEFAULT NULL::text,
  p_entity_type text DEFAULT NULL::text,
  p_entity_id uuid DEFAULT NULL::uuid
) RETURNS TABLE(upload_key text, final_key text, expires_at timestamp with time zone, kind text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_rule public.media_type_rules;
  v_expires timestamptz;
  v_owner uuid;
  v_limit bigint;
  v_purpose text;
begin
  if p_space is null or p_space not in ('system', 'personal', 'avatar') then
    raise exception 'unknown space %', p_space using errcode = '22023';
  end if;
  if p_space = 'system' then
    perform public.fc_media_assert_media_actor(p_actor);
  elsif p_space = 'avatar' then
    if p_actor is null or not exists (select 1 from auth.users where id = p_actor) then
      raise exception 'sign in first' using errcode = '42501';
    end if;
    v_owner := p_actor;
    v_purpose := 'avatar';
  elsif not public.fc_media_check_actor_upload_personal(p_actor) then
    raise exception 'teacher role required' using errcode = '42501';
  else
    v_owner := p_actor;
  end if;

  if p_space <> 'system' and (p_module is not null or p_entity_type is not null or p_entity_id is not null) then
    raise exception 'only system media may carry a module context' using errcode = '23514';
  end if;
  if p_module is not null and p_module not in ('exams', 'stories', 'ebooks', 'curated', 'shared') then
    raise exception 'unknown module %', p_module using errcode = '22023';
  end if;
  if (p_entity_type is null) <> (p_entity_id is null) then
    raise exception 'entity type and entity id must be set together' using errcode = '22023';
  end if;
  if p_entity_type is not null and not (
    (p_entity_type = 'exam' and p_module = 'exams')
    or (p_entity_type in ('story', 'story_chapter') and p_module = 'stories')
    or (p_entity_type in ('ebook', 'ebook_chapter') and p_module = 'ebooks')
    or (p_entity_type = 'curated_deck' and p_module = 'curated')
  ) then
    raise exception 'entity type % does not match module %', p_entity_type, coalesce(p_module, 'null') using errcode = '23514';
  end if;

  select * into v_rule from public.media_type_rules r where r.mime_type = p_mime;
  if not found then
    raise exception 'file type % is not allowed', p_mime using errcode = '23514';
  end if;
  if v_purpose = 'avatar' and v_rule.kind <> 'image' then
    raise exception 'a profile picture must be an image' using errcode = '23514';
  end if;
  if p_size is null or p_size <= 0 or p_size > v_rule.max_bytes or (v_purpose = 'avatar' and p_size > 1048576) then
    raise exception 'a % may be at most % bytes', case when v_purpose = 'avatar' then 'profile picture' else v_rule.kind end, case when v_purpose = 'avatar' then 1048576 else v_rule.max_bytes end using errcode = '23514';
  end if;
  if p_ttl_seconds is null or p_ttl_seconds not between 30 and 900 then
    raise exception 'the upload window must be 30 to 900 seconds' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 200 then
    raise exception 'the name must be 1 to 200 characters' using errcode = '22023';
  end if;
  if (select count(*) from public.media_uploads u where u.created_by = p_actor and u.status = 'pending' and u.expires_at > now()) >= 20 then
    raise exception 'too many uploads in progress' using errcode = '53400';
  end if;
  if v_owner is not null and v_purpose is null then
    v_limit := public.fc_media_get_personal_media_limit_bytes();
    insert into public.media_quota_usage (owner_user_id) values (v_owner) on conflict (owner_user_id) do nothing;
    update public.media_quota_usage q set used_bytes = q.used_bytes + p_size, updated_at = now()
    where q.owner_user_id = v_owner and q.used_bytes + p_size <= v_limit;
    if not found then
      raise exception 'media storage quota exceeded (limit % bytes)', v_limit using errcode = '53100';
    end if;
  end if;
  v_expires := now() + make_interval(secs => p_ttl_seconds);
  insert into public.media_uploads (
    id, upload_key, final_key, mime_type, declared_size, original_name, created_by, expires_at,
    owner_user_id, reserved_bytes, purpose, module, context_entity_type, context_entity_id
  )
  values (
    p_id, 'uploads/' || p_id::text, p_id::text || '.' || v_rule.extension, p_mime, p_size, btrim(p_name), p_actor, v_expires,
    v_owner, case when v_owner is null or v_purpose is not null then 0 else p_size end, v_purpose,
    p_module, p_entity_type, p_entity_id
  );
  return query select 'uploads/' || p_id::text, p_id::text || '.' || v_rule.extension, v_expires, v_rule.kind;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_begin_upload(p_actor uuid, p_id uuid, p_mime text, p_size bigint, p_name text, p_ttl_seconds integer, p_space text, p_module text, p_entity_type text, p_entity_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_begin_upload(p_actor uuid, p_id uuid, p_mime text, p_size bigint, p_name text, p_ttl_seconds integer, p_space text, p_module text, p_entity_type text, p_entity_id uuid) TO service_role;

comment on function public.fc_media_begin_upload(p_actor uuid, p_id uuid, p_mime text, p_size bigint, p_name text, p_ttl_seconds integer, p_space text, p_module text, p_entity_type text, p_entity_id uuid) is '
domain: media
primary_entity: upload
purpose: Begin upload (with optional module and entity context for system library uploads)
reads: auth.users, media_type_rules, media_uploads
writes: media_uploads, media_quota_usage
access: service_role
sync_impact: none
';
