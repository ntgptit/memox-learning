-- Template of the question groups of one exam section (a blueprint section = one skill). The exam screen lists these; choosing one opens the
-- group authoring flow showing only the parts the flags switch on. Content (passage, questions) is never here: it is written in the exam.
-- Changing the structure (flags, question count, range) of a template that exams already use is done by saving a NEW template, so the old one
-- stays as the exams used it. Rollback: drop table public.exam_blueprint_groups.

create table public.exam_blueprint_groups (
  id uuid not null default gen_random_uuid(),
  section_id uuid not null,
  position integer not null,
  label text not null,
  first_question integer not null,
  question_count integer not null,
  instruction text not null,
  has_example boolean not null default false,
  has_passage boolean not null default false,
  has_passage_image boolean not null default false,
  has_transcript boolean not null default false,
  question_content text not null default 'text',
  option_kind text not null default 'text',
  option_columns smallint not null default 1,
  prompt_mode text not null default 'shown',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exam_blueprint_groups_pkey primary key (id),
  constraint exam_blueprint_groups_section_id_fkey foreign key (section_id) references public.exam_blueprint_sections (id) on delete cascade,
  constraint exam_blueprint_groups_section_id_position_key unique (section_id, position),
  constraint exam_blueprint_groups_label_not_blank_check check (char_length(btrim(label)) between 1 and 40),
  constraint exam_blueprint_groups_position_check check (position > 0),
  constraint exam_blueprint_groups_first_question_check check (first_question > 0),
  constraint exam_blueprint_groups_question_count_check check (question_count between 1 and 100),
  constraint exam_blueprint_groups_instruction_length_check check (char_length(instruction) <= 500),
  constraint exam_blueprint_groups_passage_image_needs_passage_check check (has_passage or not has_passage_image),
  constraint exam_blueprint_groups_question_content_check check (question_content in ('text', 'image')),
  constraint exam_blueprint_groups_option_kind_check check (option_kind in ('text', 'image', 'image_text')),
  constraint exam_blueprint_groups_option_columns_check check (option_columns in (1, 2, 4)),
  constraint exam_blueprint_groups_prompt_mode_check check (prompt_mode in ('shown', 'hidden'))
);

create trigger trg_exam_blueprint_groups__before_update before update on public.exam_blueprint_groups
  for each row execute function private.fc_common_set_updated_at_trigger();

alter table public.exam_blueprint_groups enable row level security;

comment on table public.exam_blueprint_groups is 'Template groups of an exam section: label, question range, locked lead-in and the flags that decide which parts the authoring screen shows.';
comment on column public.exam_blueprint_groups.label is 'Shown in the group list, e.g. 1~2.';
comment on column public.exam_blueprint_groups.first_question is 'Number of the first question of the group in the exam; the range is first_question .. first_question + question_count - 1.';
comment on column public.exam_blueprint_groups.instruction is 'The lead-in (※ [1～2] ...) filled in and locked in the exam; edited only on the template screen.';
comment on column public.exam_blueprint_groups.has_passage is 'The group has one shared passage (its own authoring step before question 1).';
comment on column public.exam_blueprint_groups.question_content is 'What each question carries: text, or only an image (no printed text).';
comment on column public.exam_blueprint_groups.option_columns is 'Columns the options print in (4, 2 or 1).';
comment on column public.exam_blueprint_groups.prompt_mode is 'hidden: the paper prints only the number and points of each question.';
comment on column public.exam_blueprint_groups.has_transcript is 'Listening: the group may carry a transcript (optional, shown to the learner after answering).';
