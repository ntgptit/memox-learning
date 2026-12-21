-- Each paragraph translation belongs to one of the story's languages (WBS 25.1; stories-multilingual.md STY-73, section 7).
-- Rows of a story with no translation language cannot be placed in a language and are deleted (the count is printed).
-- Rollback plan: delete the rows whose language_id is not the story's old translation_language_id, drop the new primary key, foreign key,
-- index and column, then add back story_paragraph_translations_pkey primary key (paragraph_id). The deleted orphan rows are not restored.
alter table public.story_paragraph_translations add column language_id smallint;

update public.story_paragraph_translations t set language_id = s.translation_language_id
from public.story_chapters c join public.stories s on s.id = c.story_id
where c.id = t.chapter_id and s.translation_language_id is not null;

do $$
declare
  v_deleted integer;
begin
  delete from public.story_paragraph_translations where language_id is null;
  get diagnostics v_deleted = row_count;
  raise notice 'story_paragraph_translations: deleted % row(s) of stories without a translation language', v_deleted;
end;
$$;

alter table public.story_paragraph_translations alter column language_id set not null;
alter table public.story_paragraph_translations
  add constraint story_paragraph_translations_language_id_fkey foreign key (language_id) references public.languages (id);
create index idx_story_paragraph_translations__language_id on public.story_paragraph_translations using btree (language_id);
alter table public.story_paragraph_translations drop constraint story_paragraph_translations_pkey;
alter table public.story_paragraph_translations add constraint story_paragraph_translations_pkey primary key (paragraph_id, language_id);

comment on column public.story_paragraph_translations.language_id is 'One of the story''s translation languages (story_translation_languages); a paragraph has at most one translation per language.';
comment on table public.story_paragraph_translations is 'The translation of one text, heading or quote paragraph into one of the story''s translation languages (STY-50, STY-73). A paragraph without a row in a language is untranslated in it; that does not block publishing.';
