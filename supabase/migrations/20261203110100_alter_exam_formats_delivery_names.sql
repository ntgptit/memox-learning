-- The format names carry the delivery as the exam board writes it, PBT (paper) or IBT (internet), in every language of the app, instead of the
-- English "(paper)" / "(computer)" (owner 2026-12-03).
-- Rollback: set the names back to 'TOPIK I (paper)', 'TOPIK II (paper)', 'TOPIK I (computer)', 'TOPIK II (computer)'.
update public.exam_formats
set name = case code when 'topik-i' then 'TOPIK I' when 'topik-ii' then 'TOPIK II' else name end || case delivery when 'pbt' then ' (PBT)' else ' (IBT)' end
where code in ('topik-i', 'topik-ii');
