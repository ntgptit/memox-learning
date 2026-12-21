CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_chapter_progress(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_revision_id uuid,
  p_page_id text,
  p_block_id text,
  p_char_offset integer,
  p_block_position integer,
  p_completion_pct smallint,
  p_read_at timestamp with time zone
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user_id uuid := (select auth.uid());
  v_char_offset integer := coalesce(p_char_offset, 0);
  v_block_position integer := coalesce(p_block_position, 0);
  v_completion_pct smallint := coalesce(p_completion_pct, 0);
  v_read_at timestamptz := least(coalesce(p_read_at, now()), now());
  v_book public.ebooks;
  v_chapter public.ebook_chapters;
  v_id text;
begin
  if v_user_id is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if p_ebook_id is null or p_chapter_id is null then
    raise exception 'ebook_id and chapter_id are required' using errcode = '22023';
  end if;
  select * into v_book from public.ebooks b where b.id = p_ebook_id;
  if not found then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  select * into v_chapter
  from public.ebook_chapters c
  where c.id = p_chapter_id and c.ebook_id = p_ebook_id;
  if not found then
    raise exception 'chapter does not belong to ebook' using errcode = '23503';
  end if;
  if not public.fc_accounts_check_permission('stories.edit') then
    if v_book.access_mode <> 'public_authenticated' or v_book.published_at is null or v_chapter.published_at is null then
      raise exception 'ebook chapter is not accessible' using errcode = '42501';
    end if;
  end if;
  if p_revision_id is not null and not exists (
    select 1 from public.ebook_chapter_revisions r where r.id = p_revision_id and r.chapter_id = p_chapter_id
  ) then
    raise exception 'revision does not belong to chapter' using errcode = '23503';
  end if;
  if v_char_offset < 0 or v_block_position < 0 then
    raise exception 'char_offset and block_position must be non-negative' using errcode = '22023';
  end if;
  if v_completion_pct < 0 or v_completion_pct > 100 then
    raise exception 'completion_pct must be between 0 and 100' using errcode = '22023';
  end if;

  v_id := v_user_id::text || ':' || p_chapter_id::text;

  insert into public.user_ebook_chapter_progress (
    id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id,
    char_offset, block_position, completion_pct, read_at
  ) values (
    v_id, v_user_id, p_ebook_id, p_chapter_id, p_revision_id, p_page_id, p_block_id,
    v_char_offset, v_block_position, v_completion_pct, v_read_at
  )
  on conflict (user_id, chapter_id) do update
    set completion_pct = greatest(public.user_ebook_chapter_progress.completion_pct, excluded.completion_pct),
        revision_id = case
          when excluded.read_at >= public.user_ebook_chapter_progress.read_at then excluded.revision_id
          else public.user_ebook_chapter_progress.revision_id
        end,
        page_id = case
          when excluded.read_at >= public.user_ebook_chapter_progress.read_at then excluded.page_id
          else public.user_ebook_chapter_progress.page_id
        end,
        block_id = case
          when excluded.read_at >= public.user_ebook_chapter_progress.read_at then excluded.block_id
          else public.user_ebook_chapter_progress.block_id
        end,
        char_offset = case
          when excluded.read_at >= public.user_ebook_chapter_progress.read_at then excluded.char_offset
          else public.user_ebook_chapter_progress.char_offset
        end,
        block_position = case
          when excluded.read_at >= public.user_ebook_chapter_progress.read_at then excluded.block_position
          else public.user_ebook_chapter_progress.block_position
        end,
        read_at = greatest(public.user_ebook_chapter_progress.read_at, excluded.read_at);

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_chapter_progress(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_page_id text, p_block_id text, p_char_offset integer, p_block_position integer, p_completion_pct smallint, p_read_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_chapter_progress(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_page_id text, p_block_id text, p_char_offset integer, p_block_position integer, p_completion_pct smallint, p_read_at timestamp with time zone) TO authenticated;

comment on function public.fc_ebooks_upsert_chapter_progress(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_page_id text, p_block_id text, p_char_offset integer, p_block_position integer, p_completion_pct smallint, p_read_at timestamp with time zone) is '
domain: ebooks
primary_entity: user_ebook_chapter_progress
purpose: Merge chapter-level progress for the signed-in learner on an accessible chapter keeping monotonic completion_pct and newest read_at anchor
reads: ebooks, ebook_chapters, ebook_chapter_revisions
writes: user_ebook_chapter_progress
access: authenticated (own row)
sync_impact: user_ebooks
';
