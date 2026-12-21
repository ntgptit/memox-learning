CREATE OR REPLACE FUNCTION private.fc_media_guard_media_assets_ebook_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if (tg_op = 'DELETE' or (old.status = 'published' and new.status <> 'published'))
     and public.fc_ebooks_check_media_in_use(old.id) then
    raise exception 'a published ebook, audio track, or revision learners review, uses this file' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_media_guard_media_assets_ebook_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_media_guard_media_assets_ebook_trigger() is '
domain: media
primary_entity: media_assets_ebook
purpose: Trigger: keep a media asset published and undeleted while a published ebook, audio track, or learner-reviewed revision uses it (EB12)
reads: ebook_series, ebooks, ebook_chapters, ebook_chapter_revisions, ebook_audio_tracks, user_ebook_answers
writes: none
access: trigger
sync_impact: none
';
