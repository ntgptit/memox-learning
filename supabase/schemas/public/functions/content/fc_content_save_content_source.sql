CREATE OR REPLACE FUNCTION public.fc_content_save_content_source(p_id uuid, p_name text, p_author text, p_url text, p_license text, p_license_note text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_before public.content_sources;
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  if p_id is null then
    insert into public.content_sources (name, author, url, license, license_note)
    values (btrim(p_name), nullif(btrim(p_author), ''), nullif(btrim(p_url), ''), p_license, nullif(btrim(p_license_note), ''))
    returning id into v_id;
    perform public.fc_admin_write_audit('content.source_created', 'content_source', v_id::text, null, jsonb_build_object('name', btrim(p_name), 'license', p_license));
    return v_id;
  end if;
  select * into v_before from public.content_sources where id = p_id for update;
  if not found then
    raise exception 'unknown source' using errcode = '22023';
  end if;
  update public.content_sources
  set name = btrim(p_name), author = nullif(btrim(p_author), ''), url = nullif(btrim(p_url), ''), license = p_license,
      license_note = nullif(btrim(p_license_note), ''), updated_at = now()
  where id = p_id;
  perform public.fc_admin_write_audit(
    'content.source_updated', 'content_source', p_id::text,
    jsonb_build_object('name', v_before.name, 'license', v_before.license),
    jsonb_build_object('name', btrim(p_name), 'license', p_license)
  );
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_save_content_source(p_id uuid, p_name text, p_author text, p_url text, p_license text, p_license_note text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_save_content_source(p_id uuid, p_name text, p_author text, p_url text, p_license text, p_license_note text) TO authenticated;

comment on function public.fc_content_save_content_source(p_id uuid, p_name text, p_author text, p_url text, p_license text, p_license_note text) is '
domain: content
primary_entity: content_source
purpose: Save content source
reads: content_sources
writes: content_sources
access: authenticated
sync_impact: content_sources
';
