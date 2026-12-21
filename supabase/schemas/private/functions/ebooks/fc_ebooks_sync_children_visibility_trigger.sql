CREATE OR REPLACE FUNCTION private.fc_ebooks_sync_children_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  update public.ebook_chapters c set status = c.status
  where c.ebook_id = new.id
    and c.is_visible is distinct from (
      c.status = 'published' and c.deleted_at is null and c.published_revision_id is not null and new.is_visible
    );
  update public.ebook_translation_languages l set status = l.status
  where l.ebook_id = new.id
    and l.is_visible is distinct from (
      l.status = 'published' and new.is_visible
    );
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_sync_children_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_sync_children_visibility_trigger() is '
domain: ebooks
primary_entity: ebook
purpose: Trigger: after an ebook changes visibility, recompute is_visible of its chapters and translation languages
reads: ebooks, ebook_chapters, ebook_translation_languages
writes: ebook_chapters, ebook_translation_languages
access: trigger
sync_impact: global_ebook_catalogue, ebook_content
';
