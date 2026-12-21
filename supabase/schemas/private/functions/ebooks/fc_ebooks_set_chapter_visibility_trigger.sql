CREATE OR REPLACE FUNCTION private.fc_ebooks_set_chapter_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  new.is_visible := new.status = 'published'
    and new.deleted_at is null
    and new.published_revision_id is not null
    and exists (
      select 1 from public.ebooks b
      where b.id = new.ebook_id and b.is_visible
    );
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_set_chapter_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_set_chapter_visibility_trigger() is '
domain: ebooks
primary_entity: ebook_chapter
purpose: Trigger: compute ebook_chapters.is_visible (published, not deleted, has published_revision_id, in a visible ebook) before a chapter is written
reads: ebooks
writes: ebook_chapters
access: trigger
sync_impact: global_ebook_catalogue, ebook_content
';
