-- TOPIK II reading (paper): the 19 template groups approved by the owner on 2026-11-23, inferred from the published 102nd exam
-- (docs/work/specs/2026-11-23-exam-creation-from-templates.md section 10). Every group: lead-in locked, no <보기>, no passage image,
-- text options, printed question text. Differences: shared passage (7 groups), image-only questions (5~8, 9~10), 4 columns for 39~41.
-- The section is looked up by format code, delivery and skill, never by id.

do $$
declare
  v_section public.exam_blueprint_sections;
  v_total integer;
  v_next integer := 1;
  v_group record;
begin
  select s.* into v_section
  from public.exam_blueprint_sections s
  join public.exam_blueprints b on b.id = s.blueprint_id and b.status = 'active'
  join public.exam_formats f on f.id = b.format_id
  where f.code = 'topik-ii' and f.delivery = 'pbt' and s.skill = 'reading'
  order by b.version desc
  limit 1;
  if v_section.id is null then
    raise exception 'no active TOPIK II paper reading section to attach the group templates to';
  end if;

  insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_passage, question_content, option_columns)
  select v_section.id, v.position, v.label, v.first_question, v.question_count, v.instruction, v.has_passage, v.question_content, v.option_columns
  from (values
    (1, '1~2', 1, 2, '※ [1～2] (   )에 들어갈 말로 가장 알맞은 것을 고르십시오.', false, 'text', 1),
    (2, '3~4', 3, 2, '※ [3～4] 밑줄 친 부분과 의미가 가장 비슷한 것을 고르십시오.', false, 'text', 1),
    (3, '5~8', 5, 4, '※ [5～8] 다음은 무엇에 대한 글인지 고르십시오.', false, 'image', 1),
    (4, '9~10', 9, 2, '※ [9～10] 다음 글 또는 그래프의 내용과 같은 것을 고르십시오.', false, 'image', 1),
    (5, '11~12', 11, 2, '※ [11～12] 다음 글 또는 그래프의 내용과 같은 것을 고르십시오.', false, 'text', 1),
    (6, '13~15', 13, 3, '※ [13～15] 다음을 순서에 맞게 배열한 것을 고르십시오.', false, 'text', 1),
    (7, '16~18', 16, 3, '※ [16～18] (   )에 들어갈 말로 가장 알맞은 것을 고르십시오.', false, 'text', 1),
    (8, '19~20', 19, 2, '※ [19～20] 다음을 읽고 물음에 답하십시오.', true, 'text', 1),
    (9, '21~22', 21, 2, '※ [21～22] 다음을 읽고 물음에 답하십시오.', true, 'text', 1),
    (10, '23~24', 23, 2, '※ [23～24] 다음을 읽고 물음에 답하십시오.', true, 'text', 1),
    (11, '25~27', 25, 3, '※ [25～27] 다음 신문 기사의 제목을 가장 잘 설명한 것을 고르십시오.', false, 'text', 1),
    (12, '28~31', 28, 4, '※ [28～31] (   )에 들어갈 말로 가장 알맞은 것을 고르십시오.', false, 'text', 1),
    (13, '32~34', 32, 3, '※ [32～34] 다음을 읽고 글의 내용과 같은 것을 고르십시오.', false, 'text', 1),
    (14, '35~38', 35, 4, '※ [35～38] 다음을 읽고 글의 주제로 가장 알맞은 것을 고르십시오.', false, 'text', 1),
    (15, '39~41', 39, 3, '※ [39～41] 주어진 문장이 들어갈 곳으로 가장 알맞은 것을 고르십시오.', false, 'text', 4),
    (16, '42~43', 42, 2, '※ [42～43] 다음을 읽고 물음에 답하십시오.', true, 'text', 1),
    (17, '44~45', 44, 2, '※ [44～45] 다음을 읽고 물음에 답하십시오.', true, 'text', 1),
    (18, '46~47', 46, 2, '※ [46～47] 다음을 읽고 물음에 답하십시오.', true, 'text', 1),
    (19, '48~50', 48, 3, '※ [48～50] 다음을 읽고 물음에 답하십시오.', true, 'text', 1)
  ) as v(position, label, first_question, question_count, instruction, has_passage, question_content, option_columns);

  -- The ranges follow each other without a gap and add up to the question count of the section.
  select coalesce(sum(question_count), 0) into v_total from public.exam_blueprint_groups where section_id = v_section.id;
  if v_total <> v_section.question_count then
    raise exception 'template groups add up to % questions, the section has %', v_total, v_section.question_count;
  end if;
  for v_group in select first_question, question_count from public.exam_blueprint_groups where section_id = v_section.id order by position loop
    if v_group.first_question <> v_next then
      raise exception 'template group starts at question %, expected %', v_group.first_question, v_next;
    end if;
    v_next := v_next + v_group.question_count;
  end loop;
end;
$$;
