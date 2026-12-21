-- The exam's audio comes as one file for the whole exam ('single'), a file per group ('per_group') or a file per question ('per_question').
-- Rollback: restore the two-value check (only while no exam uses 'per_question').

alter table public.exams drop constraint exams_audio_mode_check;
alter table public.exams add constraint exams_audio_mode_check check (audio_mode = any (array['single'::text, 'per_group'::text, 'per_question'::text]));
