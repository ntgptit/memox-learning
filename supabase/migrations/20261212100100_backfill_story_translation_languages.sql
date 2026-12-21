-- Copy each story's single translation language into story_translation_languages as its main language (WBS 25.1; stories-multilingual.md section 7).
-- Rollback plan: delete from public.story_translation_languages (the old column stories.translation_language_id is kept until WBS 25.8).
insert into public.story_translation_languages (story_id, language_id, "position")
select s.id, s.translation_language_id, 1 from public.stories s where s.translation_language_id is not null
on conflict do nothing;
