CREATE OR REPLACE FUNCTION private.fc_ebooks_validate_translation_sources(
  p_ebook_id uuid,
  p_document jsonb,
  p_translations jsonb
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_code text;
  v_language_id smallint;
  v_source record;
  v_key text;
  v_blank constant text := '^[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]*$';
begin
  for v_code in
    select distinct src.value #>> '{}'
    from jsonb_path_query(coalesce(p_document, '{}'::jsonb), 'lax $.pages[*].blocks[*] ? (@.kind != "custom").**.translationSource.languageCode') as src(value)
    where jsonb_typeof(src.value) = 'string'
    order by 1
  loop
    select tl.language_id into v_language_id
    from public.ebook_translation_languages tl
    join public.languages l on l.id = tl.language_id
    where tl.ebook_id = p_ebook_id
      and l.code = v_code
      and tl.status = 'published'
    for share of tl;
    if v_language_id is null then
      raise exception 'translation source language % is not a published translation language of the ebook', v_code
        using errcode = '23514', hint = 'translation_source_language';
    end if;
  end loop;

  if p_translations is null then
    return;
  end if;

  for v_source in
    select distinct
      blk.value ->> 'blockId' as block_id,
      itm.value ->> 'itemId' as item_id,
      itm.value #>> '{translationSource,languageCode}' as language_code
    from jsonb_path_query(coalesce(p_document, '{}'::jsonb), 'lax $.pages[*].blocks[*] ? (@.kind != "custom")') as blk(value)
    cross join lateral jsonb_path_query(blk.value, 'lax $.payload.items[*] ? (exists (@.translationSource.languageCode))') as itm(value)
  loop
    v_key := 'translationSource:' || coalesce(v_source.block_id, '') || ':' || coalesce(v_source.item_id, '');
    select l.id into v_language_id from public.languages l where l.code = v_source.language_code;
    if coalesce(p_translations -> v_source.language_code ->> v_key, '') ~ v_blank
      and coalesce(p_translations -> v_language_id::text ->> v_key, '') ~ v_blank then
      raise exception 'translation source % has no passage in %', v_key, v_source.language_code
        using errcode = '23514', hint = 'translation_source_missing';
    end if;
  end loop;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_validate_translation_sources(p_ebook_id uuid, p_document jsonb, p_translations jsonb) FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_validate_translation_sources(p_ebook_id uuid, p_document jsonb, p_translations jsonb) is '
domain: ebooks
primary_entity: ebook_translation_language
purpose: Refuse (23514) a chapter document whose translation exercises name a source language that is not a published translation language of the ebook (locking those language rows FOR SHARE), and, when translations are given, one whose source passage is empty or only whitespace (as JavaScript trim sees it) in that language (keyed by language code or id); custom blocks are not read
reads: ebook_translation_languages, languages
writes: none
access: internal
sync_impact: none
';
