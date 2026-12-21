SELECT tl.language_id,
       COALESCE(l.code, CAST(tl.language_id AS TEXT)) AS code,
       COALESCE(l.native_name, l.name, CAST(tl.language_id AS TEXT)) AS name,
       tl.position
  FROM ebook_translation_languages tl
  LEFT JOIN languages l ON CAST(l.id AS INTEGER) = tl.language_id
 WHERE tl.ebook_id = ?1
 ORDER BY tl.position ASC, tl.language_id ASC
