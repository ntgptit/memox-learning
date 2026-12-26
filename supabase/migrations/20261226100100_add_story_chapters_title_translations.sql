-- A chapter's title per translation language (docs/product/features/stories-editions.md ED6, STY-92).
-- Rollback plan: alter table public.story_chapters drop column title_translations (after the sync config stops selecting it).
alter table public.story_chapters add column title_translations jsonb default '{}'::jsonb not null;
alter table public.story_chapters
  add constraint story_chapters_title_translations_check check (jsonb_typeof(title_translations) = 'object');

comment on column public.story_chapters.title_translations is 'Chapter titles keyed by language id as text (like story_glossary_terms.meanings); a missing key shows the original title (STY-92).';
