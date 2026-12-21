CREATE OR REPLACE FUNCTION private.fc_ebooks_set_book_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  new.is_visible := new.status = 'published' and new.deleted_at is null
    and exists (
      select 1 from public.ebook_series s
      where s.id = new.series_id and s.status = 'published' and s.deleted_at is null
    );
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_set_book_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_set_book_visibility_trigger() is '
domain: ebooks
primary_entity: ebook
purpose: Trigger: compute ebooks.is_visible (published, not deleted, in a published, not deleted series) before an ebook is written
reads: ebook_series
writes: ebooks
access: trigger
sync_impact: global_ebook_catalogue, ebook_content
';
