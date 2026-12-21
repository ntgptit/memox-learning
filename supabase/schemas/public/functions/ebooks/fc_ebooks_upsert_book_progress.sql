CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_book_progress(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_page_id text,
  p_block_id text,
  p_read_at timestamp with time zone
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user_id uuid := (select auth.uid());
  v_read_at timestamptz := least(coalesce(p_read_at, now()), now());
  v_book public.ebooks;
  v_chapter public.ebook_chapters;
  v_is_editor boolean;
  v_id text;
begin
  if v_user_id is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if p_ebook_id is null then
    raise exception 'ebook_id is required' using errcode = '22023';
  end if;
  select * into v_book from public.ebooks b where b.id = p_ebook_id;
  if not found then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  v_is_editor := public.fc_accounts_check_permission('stories.edit');
  if not v_is_editor then
    if v_book.access_mode <> 'public_authenticated' or v_book.published_at is null then
      raise exception 'ebook is not accessible' using errcode = '42501';
    end if;
  end if;
  if p_chapter_id is not null then
    select * into v_chapter
    from public.ebook_chapters c
    where c.id = p_chapter_id and c.ebook_id = p_ebook_id;
    if not found then
      raise exception 'chapter does not belong to ebook' using errcode = '23503';
    end if;
    if not v_is_editor and v_chapter.published_at is null then
      raise exception 'chapter is not accessible' using errcode = '42501';
    end if;
  end if;

  v_id := v_user_id::text || ':' || p_ebook_id::text;

  insert into public.user_ebook_book_progress (id, user_id, ebook_id, chapter_id, page_id, block_id, read_at)
  values (v_id, v_user_id, p_ebook_id, p_chapter_id, p_page_id, p_block_id, v_read_at)
  on conflict (user_id, ebook_id) do update
    set chapter_id = excluded.chapter_id,
        page_id = excluded.page_id,
        block_id = excluded.block_id,
        read_at = excluded.read_at
    where excluded.read_at >= public.user_ebook_book_progress.read_at;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_book_progress(p_ebook_id uuid, p_chapter_id uuid, p_page_id text, p_block_id text, p_read_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_book_progress(p_ebook_id uuid, p_chapter_id uuid, p_page_id text, p_block_id text, p_read_at timestamp with time zone) TO authenticated;

comment on function public.fc_ebooks_upsert_book_progress(p_ebook_id uuid, p_chapter_id uuid, p_page_id text, p_block_id text, p_read_at timestamp with time zone) is '
domain: ebooks
primary_entity: user_ebook_book_progress
purpose: Merge book-level reading position for the signed-in learner on an accessible ebook using last-write-wins by read_at
reads: ebooks, ebook_chapters
writes: user_ebook_book_progress
access: authenticated (own row)
sync_impact: user_ebooks
';
