CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_audio_track_slot(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_track_key text,
  p_label text
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_track_key text := btrim(coalesce(p_track_key, ''));
  v_label text := btrim(coalesce(p_label, ''));
  v_id text;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null then
    raise exception 'ebook_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebooks b where b.id = p_ebook_id and b.deleted_at is null) then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if p_chapter_id is not null and not exists (
    select 1 from public.ebook_chapters c where c.id = p_chapter_id and c.ebook_id = p_ebook_id and c.deleted_at is null
  ) then
    raise exception 'chapter does not belong to ebook' using errcode = '23503';
  end if;
  if char_length(v_track_key) not between 1 and 120 then
    raise exception 'track_key must be 1 to 120 characters' using errcode = '22023';
  end if;

  v_id := p_ebook_id::text || ':' || v_track_key;

  insert into public.ebook_audio_tracks (id, ebook_id, chapter_id, track_key, label, status, updated_by)
  values (v_id, p_ebook_id, p_chapter_id, v_track_key, v_label, 'pending', (select auth.uid()))
  on conflict (ebook_id, track_key) do update
    set chapter_id = case
          when excluded.chapter_id is null then public.ebook_audio_tracks.chapter_id
          when public.ebook_audio_tracks.chapter_id = excluded.chapter_id then public.ebook_audio_tracks.chapter_id
          else null
        end,
        label = excluded.label,
        updated_by = excluded.updated_by;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_audio_track_slot(p_ebook_id uuid, p_chapter_id uuid, p_track_key text, p_label text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_audio_track_slot(p_ebook_id uuid, p_chapter_id uuid, p_track_key text, p_label text) TO authenticated;

comment on function public.fc_ebooks_upsert_audio_track_slot(p_ebook_id uuid, p_chapter_id uuid, p_track_key text, p_label text) is '
domain: ebooks
primary_entity: ebook_audio_track
purpose: Declare or update an audio track slot for an ebook while preserving any already attached media asset; a track key declared by a second chapter becomes shared (chapter_id null) instead of moving to that chapter
reads: ebooks, ebook_chapters
writes: ebook_audio_tracks
access: authenticated (content editor)
sync_impact: ebook_content
';
