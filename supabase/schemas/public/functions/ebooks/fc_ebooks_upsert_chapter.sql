CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_chapter(
  p_id uuid,
  p_ebook_id uuid,
  p_chapter_number integer,
  p_title text,
  p_page_label_range text,
  p_status text
) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_title text := btrim(coalesce(p_title, ''));
  v_page_label_range text := btrim(coalesce(p_page_label_range, ''));
  v_status text := coalesce(p_status, 'draft');
  v_existing_ebook_id uuid;
  v_existing_revision_id uuid;
  v_rev_media_ids uuid[];
  v_rev_document jsonb;
  v_distinct_media_ids uuid[];
  v_published_media_count integer;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null then
    raise exception 'ebook_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebooks b where b.id = p_ebook_id and b.deleted_at is null) then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if p_chapter_number is null or p_chapter_number < 0 then
    raise exception 'chapter_number must be non-negative' using errcode = '22023';
  end if;
  if char_length(v_title) not between 1 and 200 then
    raise exception 'chapter title must be 1 to 200 characters' using errcode = '22023';
  end if;
  if v_status not in ('draft', 'published', 'archived') then
    raise exception 'unknown status %', v_status using errcode = '22023';
  end if;
  if p_id is not null then
    select c.ebook_id, c.published_revision_id into v_existing_ebook_id, v_existing_revision_id
    from public.ebook_chapters c
    where c.id = p_id
    for update;
    if found and v_existing_ebook_id <> p_ebook_id then
      raise exception 'cannot move an existing chapter to another ebook' using errcode = '22023';
    end if;
  end if;
  if v_status = 'published' then
    if v_existing_revision_id is null then
      raise exception 'publish a chapter revision before setting status to published' using errcode = '23514';
    end if;
    select r.media_asset_ids, r.document_json into v_rev_media_ids, v_rev_document
    from public.ebook_chapter_revisions r
    where r.id = v_existing_revision_id;
    perform private.fc_ebooks_validate_translation_sources(p_ebook_id, v_rev_document, null);
    if array_position(coalesce(v_rev_media_ids, '{}'::uuid[]), null) is not null then
      raise exception 'all media assets in a published revision must be published system assets' using errcode = '23514';
    end if;
    v_distinct_media_ids := array(
      select distinct m from unnest(coalesce(v_rev_media_ids, '{}'::uuid[])) as m order by m
    );
    if cardinality(v_distinct_media_ids) > 0 then
      perform ma.id
      from public.media_assets ma
      where ma.id = any (v_distinct_media_ids)
      order by ma.id
      for share;

      select count(*) into v_published_media_count
      from public.media_assets ma
      where ma.id = any (v_distinct_media_ids)
        and ma.status = 'published'
        and ma.owner_user_id is null
        and ma.owner_org_id is null
        and ma.purpose is null;

      if v_published_media_count <> cardinality(v_distinct_media_ids) then
        raise exception 'all media assets in a published revision must be published system assets' using errcode = '23514';
      end if;
    end if;
  end if;

  insert into public.ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, status)
  values (v_id, p_ebook_id, p_chapter_number, v_title, v_page_label_range, v_status)
  on conflict (id) do update
    set chapter_number = excluded.chapter_number,
        title = excluded.title,
        page_label_range = excluded.page_label_range,
        status = excluded.status,
        published_at = case
          when excluded.status = 'published' then coalesce(public.ebook_chapters.published_at, now())
          else public.ebook_chapters.published_at
        end,
        deleted_at = null
  returning id into v_id;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_chapter(p_id uuid, p_ebook_id uuid, p_chapter_number integer, p_title text, p_page_label_range text, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_chapter(p_id uuid, p_ebook_id uuid, p_chapter_number integer, p_title text, p_page_label_range text, p_status text) TO authenticated;

comment on function public.fc_ebooks_upsert_chapter(p_id uuid, p_ebook_id uuid, p_chapter_number integer, p_title text, p_page_label_range text, p_status text) is '
domain: ebooks
primary_entity: ebook_chapter
purpose: Create or update an ebook chapter metadata row; forbids reparenting and, before (re-)publishing, re-verifies published revision media under FOR SHARE lock and that every translation source language of the revision is a published translation language of the ebook
reads: ebooks, ebook_chapters, ebook_chapter_revisions, media_assets, ebook_translation_languages, languages
writes: ebook_chapters
access: authenticated (content editor)
sync_impact: global_ebook_catalogue
';
