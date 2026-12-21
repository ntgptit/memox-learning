CREATE OR REPLACE FUNCTION public.fc_ebooks_set_translation_language(
  p_ebook_id uuid,
  p_language_id smallint,
  p_status text,
  p_position integer
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_status text := coalesce(p_status, 'draft');
  v_position integer := coalesce(p_position, 0);
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null or p_language_id is null then
    raise exception 'ebook_id and language_id are required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebooks b where b.id = p_ebook_id and b.deleted_at is null) then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if not exists (select 1 from public.languages l where l.id = p_language_id) then
    raise exception 'unknown language_id' using errcode = '23503';
  end if;
  if v_status not in ('draft', 'published', 'archived') then
    raise exception 'unknown status %', v_status using errcode = '22023';
  end if;
  if v_position < 0 then
    raise exception 'position must be non-negative' using errcode = '22023';
  end if;
  perform 1
  from public.ebook_translation_languages tl
  where tl.ebook_id = p_ebook_id and tl.language_id = p_language_id
  for update;
  if v_status <> 'published' and exists (
    select 1
    from public.ebook_chapters c
    join public.ebook_chapter_revisions r on r.id = c.published_revision_id
    join public.languages l on l.id = p_language_id
    where c.ebook_id = p_ebook_id
      and c.deleted_at is null
      and c.status = 'published'
      and jsonb_path_exists(
        r.document_json,
        'lax $.pages[*].blocks[*] ? (@.kind != "custom").**.translationSource ? (@.languageCode == $code)',
        jsonb_build_object('code', l.code)
      )
  ) then
    raise exception 'language % is the source language of a published translation exercise', p_language_id
      using errcode = '23514', hint = 'translation_source_language';
  end if;

  insert into public.ebook_translation_languages (ebook_id, language_id, status, position)
  values (p_ebook_id, p_language_id, v_status, v_position)
  on conflict (ebook_id, language_id) do update
    set status = excluded.status,
        position = excluded.position;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_set_translation_language(p_ebook_id uuid, p_language_id smallint, p_status text, p_position integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_set_translation_language(p_ebook_id uuid, p_language_id smallint, p_status text, p_position integer) TO authenticated;

comment on function public.fc_ebooks_set_translation_language(p_ebook_id uuid, p_language_id smallint, p_status text, p_position integer) is '
domain: ebooks
primary_entity: ebook_translation_language
purpose: Upsert a translation language and its publish status and ordering for an ebook; locks the language row, then refuses to take a language out of published while a published, not deleted chapter of the book has a published revision that uses it as the source language of a translation exercise (fc_ebooks_upsert_chapter re-checks before a chapter is published again)
reads: ebooks, languages, ebook_chapters, ebook_chapter_revisions
writes: ebook_translation_languages
access: authenticated (content editor)
sync_impact: global_ebook_catalogue
';
