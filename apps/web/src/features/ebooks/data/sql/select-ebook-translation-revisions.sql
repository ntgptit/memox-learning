SELECT id, revision_id, chapter_id, ebook_id, language_id, translations_json
  FROM ebook_chapter_translation_revisions
 WHERE revision_id = ?1
 ORDER BY language_id ASC
