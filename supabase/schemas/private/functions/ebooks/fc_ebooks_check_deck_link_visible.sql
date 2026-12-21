CREATE OR REPLACE FUNCTION private.fc_ebooks_check_deck_link_visible(p_ebook_id uuid, p_language_id smallint) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1
    from public.ebooks b
    join public.ebook_translation_languages tl on tl.ebook_id = b.id and tl.language_id = p_language_id
    where b.id = p_ebook_id
      and b.is_visible
      and b.access_mode = 'public_authenticated'
      and tl.is_visible
  );
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_check_deck_link_visible(p_ebook_id uuid, p_language_id smallint) FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_check_deck_link_visible(p_ebook_id uuid, p_language_id smallint) is '
domain: ebooks
primary_entity: ebook_deck_link
purpose: Tell whether a deck link of one ebook and translation language may sync to learners: the ebook is visible and public to signed-in learners and that same ebook shows that translation language
reads: ebooks, ebook_translation_languages
writes: none
access: internal
sync_impact: global_ebook_catalogue
';
