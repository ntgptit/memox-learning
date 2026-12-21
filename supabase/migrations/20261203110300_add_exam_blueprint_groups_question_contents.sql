-- What each question of a template group carries, one entry per question, when the questions of one group differ: TOPIK II reading 9~12 is one
-- lead-in over two pictures (9, 10) and two texts (11, 12). Null: every question carries question_content.
-- Rollback: alter table public.exam_blueprint_groups drop column question_contents;
alter table public.exam_blueprint_groups add column question_contents text[];
alter table public.exam_blueprint_groups add constraint exam_blueprint_groups_question_contents_check check (
  question_contents is null
  or (cardinality(question_contents) = question_count and question_contents <@ array['text', 'image']::text[])
);
comment on column public.exam_blueprint_groups.question_contents is 'Per question (in order): text or image; null when every question carries question_content.';
