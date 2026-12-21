CREATE OR REPLACE FUNCTION public.fc_content_save_content_tag(p_id uuid, p_kind text, p_slug text, p_name text, p_sort_order integer DEFAULT 0) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_before public.content_tags;
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  if p_id is null then
    insert into public.content_tags (kind, slug, name, sort_order) values (p_kind, p_slug, btrim(p_name), coalesce(p_sort_order, 0))
    returning id into v_id;
    perform public.fc_admin_write_audit('content.tag_created', 'content_tag', v_id::text, null, jsonb_build_object('kind', p_kind, 'slug', p_slug, 'name', btrim(p_name)));
    return v_id;
  end if;
  select * into v_before from public.content_tags where id = p_id for update;
  if not found then
    raise exception 'unknown tag' using errcode = '22023';
  end if;
  update public.content_tags set kind = p_kind, slug = p_slug, name = btrim(p_name), sort_order = coalesce(p_sort_order, 0) where id = p_id;
  perform public.fc_admin_write_audit(
    'content.tag_updated', 'content_tag', p_id::text,
    jsonb_build_object('kind', v_before.kind, 'slug', v_before.slug, 'name', v_before.name),
    jsonb_build_object('kind', p_kind, 'slug', p_slug, 'name', btrim(p_name))
  );
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_save_content_tag(p_id uuid, p_kind text, p_slug text, p_name text, p_sort_order integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_save_content_tag(p_id uuid, p_kind text, p_slug text, p_name text, p_sort_order integer) TO authenticated;

comment on function public.fc_content_save_content_tag(p_id uuid, p_kind text, p_slug text, p_name text, p_sort_order integer) is '
domain: content
primary_entity: content_tag
purpose: Save content tag
reads: content_tags
writes: content_tags
access: authenticated
sync_impact: content_tags
';
