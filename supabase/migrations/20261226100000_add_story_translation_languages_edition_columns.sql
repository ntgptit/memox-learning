-- A translation language becomes an edition of the story: its own title, description and visibility
-- (docs/product/features/stories-editions.md ED6, ED7, STY-90..STY-92).
-- Rollback plan: alter table public.story_translation_languages drop column title, drop column description, drop column status
-- (after the sync config stops selecting them).
alter table public.story_translation_languages add column title text;
alter table public.story_translation_languages add column description text;
alter table public.story_translation_languages add column status text default 'draft' not null;

-- Every language that exists today is already shown to readers.
update public.story_translation_languages set status = 'published';

alter table public.story_translation_languages
  add constraint story_translation_languages_title_check check (title is null or char_length(btrim(title)) between 1 and 200);
alter table public.story_translation_languages
  add constraint story_translation_languages_description_check check (description is null or char_length(description) <= 4000);
alter table public.story_translation_languages
  add constraint story_translation_languages_status_check check (status = any (array['draft'::text, 'published'::text]));

comment on column public.story_translation_languages.title is 'The story''s title in this language; null shows the original title (STY-92).';
comment on column public.story_translation_languages.description is 'The story''s description in this language; null shows the original description (STY-92).';
comment on column public.story_translation_languages.status is 'draft: only editors see the language; published: readers see it and its chapter editions exist (STY-90, STY-91).';
