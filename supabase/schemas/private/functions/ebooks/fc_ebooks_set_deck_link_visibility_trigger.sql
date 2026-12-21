CREATE OR REPLACE FUNCTION private.fc_ebooks_set_deck_link_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  new.is_visible := private.fc_ebooks_check_deck_link_visible(new.ebook_id, new.translation_language_id);
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_set_deck_link_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_set_deck_link_visibility_trigger() is '
domain: ebooks
primary_entity: ebook_deck_link
purpose: Trigger: compute ebook_deck_links.is_visible (its own ebook visible and public, and the same ebook shows the link translation language) before a deck link is written
reads: ebooks, ebook_translation_languages
writes: ebook_deck_links
access: trigger
sync_impact: global_ebook_catalogue
';
