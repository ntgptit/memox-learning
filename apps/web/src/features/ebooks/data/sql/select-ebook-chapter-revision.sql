SELECT id,
       chapter_id,
       ebook_id,
       revision_number,
       template_key,
       schema_version,
       min_template_version,
       document_json,
       media_asset_ids
  FROM ebook_chapter_revisions
 WHERE id = ?1
