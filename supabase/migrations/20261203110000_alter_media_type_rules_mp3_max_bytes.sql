-- An mp3 may be up to 100 MiB (was 70 MiB): one recording of a whole TOPIK listening section reaches 82 MB (TOPIK II 64th). Other audio stays at 20 MiB.
-- Rollback: update public.media_type_rules set max_bytes = 73400320 where mime_type = 'audio/mpeg';
update public.media_type_rules set max_bytes = 104857600 where mime_type = 'audio/mpeg';
