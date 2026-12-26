-- Every routine that inserts a marked word now writes its language, so the column closes
-- (docs/product/features/stories-editions.md ED10; opened by 20261226100200_add_story_glossary_terms_language_id.sql).
-- Rollback plan: alter table public.story_glossary_terms alter column language_id drop not null.
update public.story_glossary_terms g set language_id = s.text_language_id
from public.story_chapters c join public.stories s on s.id = c.story_id
where c.id = g.chapter_id and g.language_id is null;

alter table public.story_glossary_terms alter column language_id set not null;
