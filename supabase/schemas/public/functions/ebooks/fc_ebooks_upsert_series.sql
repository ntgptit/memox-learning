CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_series(
  p_id uuid,
  p_slug text,
  p_title text,
  p_description text,
  p_language_id smallint,
  p_cover_media_id uuid,
  p_status text,
  p_sort_order integer
) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_slug text := btrim(coalesce(p_slug, ''));
  v_title text := btrim(coalesce(p_title, ''));
  v_description text := coalesce(p_description, '');
  v_status text := coalesce(p_status, 'draft');
  v_sort_order integer := coalesce(p_sort_order, 0);
  v_media_status text;
  v_media_kind text;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if char_length(v_slug) not between 1 and 120 then
    raise exception 'series slug must be 1 to 120 characters' using errcode = '22023';
  end if;
  if char_length(v_title) not between 1 and 200 then
    raise exception 'series title must be 1 to 200 characters' using errcode = '22023';
  end if;
  if p_language_id is null then
    raise exception 'language_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.languages l where l.id = p_language_id) then
    raise exception 'unknown language_id' using errcode = '23503';
  end if;
  if v_status not in ('draft', 'published', 'archived') then
    raise exception 'unknown status %', v_status using errcode = '22023';
  end if;
  if p_cover_media_id is not null then
    select ma.status::text, ma.kind::text into v_media_status, v_media_kind
    from public.media_assets ma
    where ma.id = p_cover_media_id
      and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    for share;
    if not found or v_media_kind <> 'image' then
      raise exception 'cover media must be a system image' using errcode = '23503';
    end if;
    if v_status = 'published' and v_media_status <> 'published' then
      raise exception 'cover media must be published before publishing series' using errcode = '23514';
    end if;
  end if;

  insert into public.ebook_series (id, slug, title, description, language_id, cover_media_id, status, sort_order)
  values (v_id, v_slug, v_title, v_description, p_language_id, p_cover_media_id, v_status, v_sort_order)
  on conflict (id) do update
    set slug = excluded.slug,
        title = excluded.title,
        description = excluded.description,
        language_id = excluded.language_id,
        cover_media_id = excluded.cover_media_id,
        status = excluded.status,
        sort_order = excluded.sort_order,
        deleted_at = null
  returning id into v_id;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_series(p_id uuid, p_slug text, p_title text, p_description text, p_language_id smallint, p_cover_media_id uuid, p_status text, p_sort_order integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_series(p_id uuid, p_slug text, p_title text, p_description text, p_language_id smallint, p_cover_media_id uuid, p_status text, p_sort_order integer) TO authenticated;

comment on function public.fc_ebooks_upsert_series(p_id uuid, p_slug text, p_title text, p_description text, p_language_id smallint, p_cover_media_id uuid, p_status text, p_sort_order integer) is '
domain: ebooks
primary_entity: ebook_series
purpose: Create or update an ebook series with media and status validation
reads: languages, media_assets, ebook_series
writes: ebook_series
access: authenticated (content editor)
sync_impact: global_ebook_catalogue
';
