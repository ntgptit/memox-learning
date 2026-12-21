-- A group of an exam that was made from a template points at it; the template decides the lead-in, the flags and the question count.
-- null = a group written by hand (every exam before the templates). Not synced to the app (question_groups has no sync stream).
-- Rollback: drop the index and the column.

alter table public.question_groups
  add column template_group_id uuid;

alter table public.question_groups
  add constraint question_groups_template_group_id_fkey foreign key (template_group_id) references public.exam_blueprint_groups (id);

create index idx_question_groups__template_group_id on public.question_groups (template_group_id) where template_group_id is not null;

comment on column public.question_groups.template_group_id is 'The template group this group was made from (exam_blueprint_groups); null for a group written by hand. A linked group keeps its lead-in, option layout and question count from the template.';
