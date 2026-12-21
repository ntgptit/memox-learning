-- The four formats that exist (TOPIK I and II, paper and computer) get their exam and level. Looked up by code, never by id: the ids differ between databases.

update public.exam_formats f
set type_id = (select t.id from public.exam_types t where t.code = 'topik'),
    level_code = case f.code when 'topik-i' then 'i' else 'ii' end,
    level_name = case f.code when 'topik-i' then 'TOPIK I' else 'TOPIK II' end
where f.code in ('topik-i', 'topik-ii') and f.type_id is null;
