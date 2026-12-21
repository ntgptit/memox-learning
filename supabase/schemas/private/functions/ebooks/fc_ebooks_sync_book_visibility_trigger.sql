CREATE OR REPLACE FUNCTION private.fc_ebooks_sync_book_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  update public.ebooks b set status = b.status
  where b.series_id = new.id
    and b.is_visible is distinct from (
      b.status = 'published' and b.deleted_at is null and new.status = 'published' and new.deleted_at is null
    );
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_sync_book_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_sync_book_visibility_trigger() is '
domain: ebooks
primary_entity: ebook_series
purpose: Trigger: after an ebook series changes status or is deleted, recompute is_visible of its ebooks
reads: ebook_series, ebooks
writes: ebooks
access: trigger
sync_impact: global_ebook_catalogue, ebook_content
';
