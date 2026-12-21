-- The number the paper prints on the first question of a section: TOPIK I reading goes on from listening (31..70), while an exam numbers its
-- questions from 1. Exams keep numbering from 1 inside (points, answer keys, template ranges); what an author or a learner reads is the paper's
-- number, first_number + (the question's place in the section - 1).
-- Rollback: alter table public.exam_blueprint_sections drop column first_number;
alter table public.exam_blueprint_sections add column first_number integer not null default 1;
alter table public.exam_blueprint_sections add constraint exam_blueprint_sections_first_number_check check (first_number between 1 and 1000);
comment on column public.exam_blueprint_sections.first_number is 'Number the paper prints on the first question of the section (TOPIK I reading: 31).';

update public.exam_blueprint_sections s set first_number = 31
from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id
where b.id = s.blueprint_id and f.code = 'topik-i' and s.skill = 'reading';
