CREATE OR REPLACE FUNCTION private.fc_ebooks_sync_deck_link_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_ebook_id uuid;
begin
  if tg_table_name = 'ebooks' then
    v_ebook_id := new.id;
  elsif tg_op = 'DELETE' then
    v_ebook_id := old.ebook_id;
  else
    v_ebook_id := new.ebook_id;
  end if;
  update public.ebook_deck_links d
  set is_visible = private.fc_ebooks_check_deck_link_visible(d.ebook_id, d.translation_language_id)
  where d.ebook_id = v_ebook_id
    and d.is_visible is distinct from private.fc_ebooks_check_deck_link_visible(d.ebook_id, d.translation_language_id);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_sync_deck_link_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_sync_deck_link_visibility_trigger() is '
domain: ebooks
primary_entity: ebook_deck_link
purpose: Trigger: after an ebook changes visibility or access mode, or one of its translation languages is written or removed, recompute is_visible of that ebook deck links
reads: ebooks, ebook_translation_languages, ebook_deck_links
writes: ebook_deck_links
access: trigger
sync_impact: global_ebook_catalogue
';
