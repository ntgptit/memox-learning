-- TOPIK I (paper): the template groups of listening (10) and reading (16), inferred from the 12 published papers (35th to 102nd) on
-- topik.go.kr and the owner's transcriptions; the layout is the same in every round. Lead-ins are those of the 102nd exam, as for TOPIK II.
-- Question numbers of an exam start at 1 per section, so reading groups cover questions 1..40 while the lead-in and the label keep the
-- numbers of the paper (31~70). The section is looked up by format code, delivery and skill, never by id.
-- Rollback: delete from public.exam_blueprint_groups where section_id in (the TOPIK I paper listening and reading sections).

do $$
declare
  v_section public.exam_blueprint_sections;
  v_total integer;
  v_next integer;
  v_group record;
  v_skill text;
begin
  foreach v_skill in array array['listening', 'reading'] loop
    select s.* into v_section
    from public.exam_blueprint_sections s
    join public.exam_blueprints b on b.id = s.blueprint_id and b.status = 'active'
    join public.exam_formats f on f.id = b.format_id
    where f.code = 'topik-i' and f.delivery = 'pbt' and s.skill = v_skill
    order by b.version desc
    limit 1;
    if v_section.id is null then
      raise exception 'no active TOPIK I paper % section to attach the group templates to', v_skill;
    end if;
    if exists (select 1 from public.exam_blueprint_groups where section_id = v_section.id) then
      raise exception 'the TOPIK I paper % section has template groups already', v_skill;
    end if;

    if v_skill = 'listening' then
      -- Every group: lead-in locked, audio of the exam, optional transcript, no passage, 4 options. <보기> on 1~4, 5~6, 7~10, 11~14, 17~21;
      -- picture options in 2 columns on 15~16; questions 1~24 print no question text, 25~30 print it.
      insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_example, has_transcript, option_kind, option_columns, prompt_mode)
      select v_section.id, v.position, v.label, v.first_question, v.question_count, v.instruction, v.has_example, true, v.option_kind, v.option_columns, v.prompt_mode
      from (values
        (1, '1~4', 1, 4, '※ [1～4] 다음을 듣고 <보기>와 같이 물음에 맞는 대답을 고르십시오.', true, 'text', 1, 'hidden'),
        (2, '5~6', 5, 2, '※ [5～6] 다음을 듣고 <보기>와 같이 이어지는 말을 고르십시오.', true, 'text', 1, 'hidden'),
        (3, '7~10', 7, 4, '※ [7～10] 여기는 어디입니까? <보기>와 같이 알맞은 것을 고르십시오.', true, 'text', 4, 'hidden'),
        (4, '11~14', 11, 4, '※ [11～14] 다음은 무엇에 대해 말하고 있습니까? <보기>와 같이 알맞은 것을 고르십시오.', true, 'text', 4, 'hidden'),
        (5, '15~16', 15, 2, '※ [15～16] 다음을 듣고 가장 알맞은 그림을 고르십시오.', false, 'image', 2, 'hidden'),
        (6, '17~21', 17, 5, '※ [17～21] 다음을 듣고 <보기>와 같이 대화 내용과 같은 것을 고르십시오.', true, 'text', 1, 'hidden'),
        (7, '22~24', 22, 3, '※ [22～24] 다음을 듣고 __여자__의 중심 생각을 고르십시오.', false, 'text', 1, 'hidden'),
        (8, '25~26', 25, 2, '※ [25～26] 다음을 듣고 물음에 답하십시오.', false, 'text', 1, 'shown'),
        (9, '27~28', 27, 2, '※ [27～28] 다음을 듣고 물음에 답하십시오.', false, 'text', 1, 'shown'),
        (10, '29~30', 29, 2, '※ [29～30] 다음을 듣고 물음에 답하십시오.', false, 'text', 1, 'shown')
      ) as v(position, label, first_question, question_count, instruction, has_example, option_kind, option_columns, prompt_mode);
    else
      -- Every group: lead-in locked, text options, printed question text except the image-only 40~42. <보기> on 31~33 and 34~39; shared
      -- passage on 49~50 to 69~70 except 57~58 (sentences to order, in the question); the passage of 63~64 is an image.
      insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_example, has_passage, has_passage_image, question_content, option_columns)
      select v_section.id, v.position, v.label, v.first_question, v.question_count, v.instruction, v.has_example, v.has_passage, v.has_passage_image, v.question_content, v.option_columns
      from (values
        (1, '31~33', 1, 3, '※ [31～33] 무엇에 대한 내용입니까? <보기>와 같이 알맞은 것을 고르십시오.', true, false, false, 'text', 4),
        (2, '34~39', 4, 6, '※ [34～39] <보기>와 같이 (   )에 들어갈 말로 가장 알맞은 것을 고르십시오.', true, false, false, 'text', 1),
        (3, '40~42', 10, 3, '※ [40～42] 다음을 읽고 맞지 __않는__ 것을 고르십시오.', false, false, false, 'image', 1),
        (4, '43~45', 13, 3, '※ [43～45] 다음을 읽고 내용이 같은 것을 고르십시오.', false, false, false, 'text', 1),
        (5, '46~48', 16, 3, '※ [46～48] 다음을 읽고 중심 내용을 고르십시오.', false, false, false, 'text', 1),
        (6, '49~50', 19, 2, '※ [49～50] 다음을 읽고 물음에 답하십시오.', false, true, false, 'text', 1),
        (7, '51~52', 21, 2, '※ [51～52] 다음을 읽고 물음에 답하십시오.', false, true, false, 'text', 1),
        (8, '53~54', 23, 2, '※ [53～54] 다음을 읽고 물음에 답하십시오.', false, true, false, 'text', 1),
        (9, '55~56', 25, 2, '※ [55～56] 다음을 읽고 물음에 답하십시오.', false, true, false, 'text', 1),
        (10, '57~58', 27, 2, '※ [57～58] 다음을 순서에 맞게 배열한 것을 고르십시오.', false, false, false, 'text', 1),
        (11, '59~60', 29, 2, '※ [59～60] 다음을 읽고 물음에 답하십시오.', false, true, false, 'text', 1),
        (12, '61~62', 31, 2, '※ [61～62] 다음을 읽고 물음에 답하십시오.', false, true, false, 'text', 1),
        (13, '63~64', 33, 2, '※ [63～64] 다음을 읽고 물음에 답하십시오.', false, true, true, 'text', 1),
        (14, '65~66', 35, 2, '※ [65～66] 다음을 읽고 물음에 답하십시오.', false, true, false, 'text', 1),
        (15, '67~68', 37, 2, '※ [67～68] 다음을 읽고 물음에 답하십시오.', false, true, false, 'text', 1),
        (16, '69~70', 39, 2, '※ [69～70] 다음을 읽고 물음에 답하십시오.', false, true, false, 'text', 1)
      ) as v(position, label, first_question, question_count, instruction, has_example, has_passage, has_passage_image, question_content, option_columns);
    end if;

    -- The ranges follow each other from question 1 without a gap and add up to the question count of the section.
    select coalesce(sum(question_count), 0) into v_total from public.exam_blueprint_groups where section_id = v_section.id;
    if v_total <> v_section.question_count then
      raise exception 'TOPIK I % template groups add up to % questions, the section has %', v_skill, v_total, v_section.question_count;
    end if;
    v_next := 1;
    for v_group in select first_question, question_count from public.exam_blueprint_groups where section_id = v_section.id order by position loop
      if v_group.first_question <> v_next then
        raise exception 'TOPIK I % template group starts at question %, expected %', v_skill, v_group.first_question, v_next;
      end if;
      v_next := v_next + v_group.question_count;
    end loop;
  end loop;
end;
$$;
