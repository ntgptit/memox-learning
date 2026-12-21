-- Drops the single translation language column; the languages live in story_translation_languages (WBS 25.8; STY-70).
-- Apply only after the M25 sync config, which no longer selects this column, runs in production.
-- Rollback plan: add the column back (smallint null, references public.languages(id)), then set it from position 1 of
-- story_translation_languages: update public.stories s set translation_language_id = l.language_id
-- from public.story_translation_languages l where l.story_id = s.id and l."position" = 1.
alter table public.stories drop column translation_language_id;
