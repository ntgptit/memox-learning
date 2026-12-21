CREATE OR REPLACE FUNCTION public.fc_ebooks_check_answer_writable(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_revision_id uuid
) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user_id uuid := (select auth.uid());
  v_book public.ebooks;
  v_chapter public.ebook_chapters;
begin
  if v_user_id is null or p_ebook_id is null or p_chapter_id is null or p_revision_id is null then
    return false;
  end if;
  if not exists (
    select 1 from public.ebook_chapter_revisions r
    where r.id = p_revision_id and r.chapter_id = p_chapter_id and r.ebook_id = p_ebook_id
  ) then
    return false;
  end if;
  if public.fc_accounts_check_permission('stories.edit') then
    return true;
  end if;
  select * into v_book from public.ebooks b where b.id = p_ebook_id;
  select * into v_chapter from public.ebook_chapters c where c.id = p_chapter_id;
  if not found or v_book.id is null then
    return false;
  end if;
  if v_book.access_mode <> 'public_authenticated' or v_book.published_at is null then
    return false;
  end if;
  return v_chapter.is_visible
    or exists (
      select 1 from public.user_ebook_answers a
      where a.user_id = v_user_id
        and a.chapter_id = p_chapter_id
        and (a.revision_id = p_revision_id or a.revision_id = v_chapter.published_revision_id)
    );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_check_answer_writable(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_check_answer_writable(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid) TO authenticated;

comment on function public.fc_ebooks_check_answer_writable(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid) is '
domain: ebooks
primary_entity: user_ebook_answers
purpose: Check whether the signed-in caller may write an answer for a given ebook chapter revision (non-recursive RLS & RPC guard against paid/class/draft access and EB12 lock poisoning)
reads: ebooks, ebook_chapters, ebook_chapter_revisions, user_ebook_answers
writes: none
access: authenticated
sync_impact: none
';
