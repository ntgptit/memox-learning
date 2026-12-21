CREATE OR REPLACE FUNCTION public.fc_ebooks_check_media_in_use(p_media uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.ebook_series s
    where s.cover_media_id = p_media and s.status = 'published' and s.deleted_at is null
  ) or exists (
    select 1 from public.ebooks b
    where b.cover_media_id = p_media and b.status = 'published' and b.deleted_at is null
  ) or exists (
    select 1 from public.ebook_chapter_revisions r
    where r.media_asset_ids @> array[p_media]
      and (
        exists (
          select 1 from public.ebook_chapters c
          where c.published_revision_id = r.id and c.status = 'published' and c.deleted_at is null
        )
        or exists (
          select 1 from public.user_ebook_answers a
          where a.revision_id = r.id
        )
      )
  ) or exists (
    select 1 from public.ebook_audio_tracks t
    where t.media_asset_id = p_media and t.status = 'published'
  )
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_check_media_in_use(p_media uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_ebooks_check_media_in_use(p_media uuid) is '
domain: ebooks
primary_entity: media_in_use
purpose: Check whether a media asset is protected by a published ebook series, book, audio track, or published/learner-answered chapter revision (EB12)
reads: ebook_series, ebooks, ebook_chapters, ebook_chapter_revisions, ebook_audio_tracks, user_ebook_answers
writes: none
access: internal
sync_impact: none
';
