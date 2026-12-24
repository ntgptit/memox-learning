CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_book(
  p_id uuid,
  p_series_id uuid,
  p_slug text,
  p_title text,
  p_level text,
  p_template_key text,
  p_fidelity_tier text,
  p_source_language_id smallint,
  p_cover_media_id uuid,
  p_access_mode text,
  p_status text
) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_slug text := btrim(coalesce(p_slug, ''));
  v_title text := btrim(coalesce(p_title, ''));
  v_level text := btrim(coalesce(p_level, ''));
  v_template_key text := btrim(coalesce(p_template_key, ''));
  v_fidelity_tier text := coalesce(p_fidelity_tier, 'crafted');
  v_access_mode text := coalesce(p_access_mode, 'public_authenticated');
  v_status text := coalesce(p_status, 'draft');
  v_media_status text;
  v_media_kind text;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_series_id is null then
    raise exception 'series_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebook_series s where s.id = p_series_id and s.deleted_at is null) then
    raise exception 'unknown ebook series' using errcode = '23503';
  end if;
  if char_length(v_slug) not between 1 and 120 then
    raise exception 'ebook slug must be 1 to 120 characters' using errcode = '22023';
  end if;
  if char_length(v_title) not between 1 and 200 then
    raise exception 'ebook title must be 1 to 200 characters' using errcode = '22023';
  end if;
  if char_length(v_template_key) not between 1 and 120 then
    raise exception 'template_key must be 1 to 120 characters' using errcode = '22023';
  end if;
  if v_fidelity_tier not in ('crafted', 'reading', 'sheet') then
    raise exception 'unknown fidelity_tier %', v_fidelity_tier using errcode = '22023';
  end if;
  if p_source_language_id is null then
    raise exception 'source_language_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.languages l where l.id = p_source_language_id) then
    raise exception 'unknown source_language_id' using errcode = '23503';
  end if;
  if v_access_mode not in ('public_authenticated', 'class_assigned', 'paid') then
    raise exception 'unknown access_mode %', v_access_mode using errcode = '22023';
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
      raise exception 'cover media must be published before publishing ebook' using errcode = '23514';
    end if;
  end if;

  if v_status = 'published' and not exists (
    select 1 from public.ebooks b where b.id = v_id and b.status = 'published' and b.deleted_at is null
  ) then
    perform private.fc_ebooks_validate_book_publishable(v_id);
  end if;

  insert into public.ebooks (
    id, series_id, slug, title, level, template_key, fidelity_tier,
    source_language_id, cover_media_id, access_mode, status, published_at
  ) values (
    v_id, p_series_id, v_slug, v_title, v_level, v_template_key, v_fidelity_tier,
    p_source_language_id, p_cover_media_id, v_access_mode, v_status,
    case when v_status = 'published' then now() else null end
  )
  on conflict (id) do update
    set series_id = excluded.series_id,
        slug = excluded.slug,
        title = excluded.title,
        level = excluded.level,
        template_key = excluded.template_key,
        fidelity_tier = excluded.fidelity_tier,
        source_language_id = excluded.source_language_id,
        cover_media_id = excluded.cover_media_id,
        access_mode = excluded.access_mode,
        status = excluded.status,
        published_at = case
          when excluded.status = 'published' then coalesce(public.ebooks.published_at, now())
          else public.ebooks.published_at
        end,
        deleted_at = null
  returning id into v_id;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_book(p_id uuid, p_series_id uuid, p_slug text, p_title text, p_level text, p_template_key text, p_fidelity_tier text, p_source_language_id smallint, p_cover_media_id uuid, p_access_mode text, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_book(p_id uuid, p_series_id uuid, p_slug text, p_title text, p_level text, p_template_key text, p_fidelity_tier text, p_source_language_id smallint, p_cover_media_id uuid, p_access_mode text, p_status text) TO authenticated;

comment on function public.fc_ebooks_upsert_book(p_id uuid, p_series_id uuid, p_slug text, p_title text, p_level text, p_template_key text, p_fidelity_tier text, p_source_language_id smallint, p_cover_media_id uuid, p_access_mode text, p_status text) is '
domain: ebooks
primary_entity: ebook
purpose: Create or update an ebook within a series with template, access mode, media and status validation; moving it to published needs a published chapter and a published translation language, saving an already published ebook does not
reads: ebook_series, languages, media_assets, ebooks, ebook_chapters, ebook_translation_languages
writes: ebooks
access: authenticated (content editor)
sync_impact: global_ebook_catalogue
';
