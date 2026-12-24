CREATE OR REPLACE FUNCTION private.fc_ebooks_validate_book_publishable(p_ebook_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not exists (
    select 1 from public.ebook_chapters c
    where c.ebook_id = p_ebook_id and c.status = 'published' and c.published_revision_id is not null and c.deleted_at is null
  ) then
    raise exception 'an ebook needs at least one published chapter before it is published'
      using errcode = '23514', hint = 'ebook_without_published_chapter';
  end if;
  if not exists (
    select 1 from public.ebook_translation_languages l
    where l.ebook_id = p_ebook_id and l.status = 'published'
  ) then
    raise exception 'an ebook needs at least one published translation language before it is published'
      using errcode = '23514', hint = 'ebook_without_published_language';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_validate_book_publishable(p_ebook_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_validate_book_publishable(p_ebook_id uuid) is '
domain: ebooks
primary_entity: ebook
purpose: Refuse (23514, with a hint naming the reason) an ebook that has no published chapter or no published translation language
reads: ebook_chapters, ebook_translation_languages
writes: none
access: internal
sync_impact: none
';
