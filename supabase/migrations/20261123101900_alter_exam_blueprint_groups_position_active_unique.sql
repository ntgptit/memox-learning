-- A template group saved as a new one takes the place of the old one, which stops being active: the position is unique among the ACTIVE groups of a section only.
-- Rollback: drop index exam_blueprint_groups_section_position_active_idx; alter table public.exam_blueprint_groups add constraint exam_blueprint_groups_section_id_position_key unique (section_id, position) (only while no inactive group shares a position).

alter table public.exam_blueprint_groups drop constraint exam_blueprint_groups_section_id_position_key;
create unique index exam_blueprint_groups_section_position_active_idx on public.exam_blueprint_groups (section_id, position) where active;
