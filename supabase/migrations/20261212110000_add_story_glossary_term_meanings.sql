-- A marked word carries one meaning per translation language of the story (WBS 25.2; stories-multilingual.md STY-76, section 7).
-- Words of a story without a translation language cannot be placed in a language: manual ones wait for review, deck ones are soft-deleted.
-- Rollback plan: set meaning from meanings ->> (the story's position-1 language) where it is null, alter column meaning set not null,
-- add back story_glossary_terms_source_content_check as in 20261207100000_create_story_glossary_terms_table.sql, then drop the check and the
-- column meanings. Review flags and soft deletes set here are not undone.
alter table public.story_glossary_terms add column meanings jsonb not null default '{}'::jsonb;
alter table public.story_glossary_terms
  add constraint story_glossary_terms_meanings_check check (jsonb_typeof(meanings) = 'object');

update public.story_glossary_terms g set meanings = jsonb_build_object(s.translation_language_id::text, g.meaning)
from public.story_chapters c join public.stories s on s.id = c.story_id
where c.id = g.chapter_id and s.translation_language_id is not null and g.meaning is not null;

update public.story_glossary_terms g set needs_review = true
where g.source = 'manual' and g.deleted_at is null and g.meanings = '{}'::jsonb;
update public.story_glossary_terms g set deleted_at = now()
where g.source = 'deck' and g.deleted_at is null and g.meanings = '{}'::jsonb;

alter table public.story_glossary_terms drop constraint story_glossary_terms_source_content_check;
alter table public.story_glossary_terms add constraint story_glossary_terms_source_content_check check (
  (source = 'manual' and card_id is null) or (source = 'deck' and card_id is not null));
comment on column public.story_glossary_terms.meanings is 'Meaning per translation language, keyed by the language id as text, 1 to 500 characters each (STY-76). A manual word has at least one unless it waits for review.';
comment on column public.story_glossary_terms.meaning is 'No longer written: the meanings are in meanings; dropped in WBS 25.8.';
