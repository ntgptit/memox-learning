CREATE OR REPLACE FUNCTION private.fc_ebooks_set_translation_language_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  new.is_visible := new.status = 'published'
    and exists (
      select 1 from public.ebooks b
      where b.id = new.ebook_id and b.is_visible
    );
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_set_translation_language_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_set_translation_language_visibility_trigger() is '
domain: ebooks
primary_entity: ebook_translation_language
purpose: Trigger: compute ebook_translation_languages.is_visible (published and parent ebook visible) before a translation language is written
reads: ebooks
writes: ebook_translation_languages
access: trigger
sync_impact: global_ebook_catalogue, ebook_content
';
