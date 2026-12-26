-- A marked word belongs to one edition of the story; today every one sits on the original text
-- (docs/product/features/stories-editions.md ED10).
-- The column stays nullable here: the two routines that insert marked words are changed next, then
-- 20261226101200_alter_story_glossary_terms_language_id_not_null.sql closes it, so no deployed routine fails in between.
-- Rollback plan: drop index idx_story_glossary_terms__language_id; alter table public.story_glossary_terms drop column language_id
-- (after the sync config stops selecting it).
alter table public.story_glossary_terms add column language_id smallint;

update public.story_glossary_terms g set language_id = s.text_language_id
from public.story_chapters c join public.stories s on s.id = c.story_id
where c.id = g.chapter_id;

alter table public.story_glossary_terms
  add constraint story_glossary_terms_language_id_fkey foreign key (language_id) references public.languages (id);
create index idx_story_glossary_terms__language_id on public.story_glossary_terms using btree (language_id);

comment on column public.story_glossary_terms.language_id is 'The language of the text the offsets count in: the story''s text language until editors can mark words on a translation.';
