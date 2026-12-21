-- Drops the single meaning column; marked words carry one meaning per language in meanings (WBS 25.8; STY-76).
-- Apply only after the M25 sync config, which no longer selects this column, runs in production.
-- Rollback plan: add the column back (text null), then set it from the story's first translation language:
-- update public.story_glossary_terms g set meaning = g.meanings ->> l.language_id::text from public.story_chapters c
-- join public.story_translation_languages l on l.story_id = c.story_id and l."position" = 1 where c.id = g.chapter_id.
alter table public.story_glossary_terms drop column meaning;
