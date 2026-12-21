-- TOPIK II reading: questions 9~12 are one group on the paper (one lead-in over two graphs, 9 and 10, then two texts, 11 and 12). The template
-- 9~10 becomes 9~12 with a content per question, 11~12 is retired and the groups after it move up one place. Exams made from the two templates
-- get one group: the questions of their 11~12 group join their 9~10 group, whose lead-in becomes the 9~12 one when it was the template's.
-- Rollback: none in place (re-create 11~12 from 20261123100300 and split the exam groups by question position).

do $$
declare
  v_section uuid;
  v_first public.exam_blueprint_groups;
  v_second public.exam_blueprint_groups;
  v_row record;
  v_offset integer;
begin
  for v_section in
    select s.id from public.exam_blueprint_sections s
    join public.exam_blueprints b on b.id = s.blueprint_id
    join public.exam_formats f on f.id = b.format_id
    where f.code = 'topik-ii' and f.delivery = 'pbt' and s.skill = 'reading'
  loop
    select * into v_first from public.exam_blueprint_groups where section_id = v_section and active and label = '9~10';
    select * into v_second from public.exam_blueprint_groups where section_id = v_section and active and label = '11~12';
    if v_first.id is null or v_second.id is null then
      continue;
    end if;

    -- The exams: every exam that has both groups keeps the first and takes the questions of the second.
    for v_row in
      select a.exam_id, a.group_id as first_group, a.position as first_position, b.group_id as second_group, b.position as second_position
      from public.exam_items a
      join public.question_groups ga on ga.id = a.group_id and ga.template_group_id = v_first.id
      join public.exam_items b on b.exam_id = a.exam_id
      join public.question_groups gb on gb.id = b.group_id and gb.template_group_id = v_second.id
    loop
      select coalesce(max(position), 0) into v_offset from public.questions where group_id = v_row.first_group;
      update public.questions set position = position + v_offset where group_id = v_row.second_group;
      update public.questions set group_id = v_row.first_group where group_id = v_row.second_group;
      update public.question_groups
      set instruction = case when instruction = v_first.instruction then '※ [9～12] 다음 글 또는 그래프의 내용과 같은 것을 고르십시오.' else instruction end,
          updated_at = now()
      where id = v_row.first_group;
      delete from public.exam_items where exam_id = v_row.exam_id and position = v_row.second_position;
      -- Close the gap one row at a time, lowest first: the key (exam_id, position) is checked per row.
      for v_offset in
        select position from public.exam_items where exam_id = v_row.exam_id and position > v_row.second_position order by position
      loop
        update public.exam_items set position = v_offset - 1 where exam_id = v_row.exam_id and position = v_offset;
      end loop;
      if not exists (select 1 from public.exam_items where group_id = v_row.second_group) then
        delete from public.question_groups where id = v_row.second_group;
      end if;
    end loop;
    -- Exam groups made from 11~12 alone (no 9~10 beside them) keep their questions and lose the link to the retired template.
    update public.question_groups set template_group_id = null where template_group_id = v_second.id;

    update public.exam_blueprint_groups set active = false, updated_at = now() where id = v_second.id;
    update public.exam_blueprint_groups
    set label = '9~12', question_count = 4, question_contents = array['image', 'image', 'text', 'text'],
        instruction = '※ [9～12] 다음 글 또는 그래프의 내용과 같은 것을 고르십시오.', updated_at = now()
    where id = v_first.id;
    for v_offset in
      select position from public.exam_blueprint_groups where section_id = v_section and active and position > v_second.position order by position
    loop
      update public.exam_blueprint_groups set position = v_offset - 1 where section_id = v_section and active and position = v_offset;
    end loop;
  end loop;
end;
$$;
