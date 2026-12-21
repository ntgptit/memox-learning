SELECT id, ebook_id, chapter_id, track_key, label, media_asset_id, duration_ms, status
  FROM ebook_audio_tracks
 WHERE ebook_id = ?1
   AND (chapter_id IS NULL OR chapter_id = ?2)
 ORDER BY track_key ASC
