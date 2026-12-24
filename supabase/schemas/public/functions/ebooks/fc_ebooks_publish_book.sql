CREATE OR REPLACE FUNCTION public.fc_ebooks_publish_book(p_ebook_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_status text;
  v_cover_media_id uuid;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  select b.status, b.cover_media_id into v_status, v_cover_media_id
  from public.ebooks b
  where b.id = p_ebook_id and b.deleted_at is null
  for update;
  if not found then
    raise exception 'unknown ebook' using errcode = '22023';
  end if;
  if v_status = 'published' then
    return p_ebook_id;
  end if;

  perform private.fc_ebooks_validate_book_publishable(p_ebook_id);
  if v_cover_media_id is not null then
    perform 1 from public.media_assets ma where ma.id = v_cover_media_id and ma.status = 'published' for share;
    if not found then
      raise exception 'cover media must be published before publishing ebook'
        using errcode = '23514', hint = 'ebook_cover_not_published';
    end if;
  end if;

  update public.ebooks
     set status = 'published', published_at = coalesce(published_at, now())
   where id = p_ebook_id;
  return p_ebook_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_publish_book(p_ebook_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_publish_book(p_ebook_id uuid) TO authenticated;

comment on function public.fc_ebooks_publish_book(p_ebook_id uuid) is '
domain: ebooks
primary_entity: ebook
purpose: Publish a whole ebook without touching its other details; refuses one with no published chapter, no published translation language or an unpublished cover; an already published ebook is left as it is
reads: ebooks, ebook_chapters, ebook_translation_languages, media_assets
writes: ebooks
access: authenticated (permission stories.edit)
sync_impact: global_ebook_catalogue, ebook_content
';
