CREATE OR REPLACE FUNCTION public.fc_exams_get_paper_number(p_snapshot jsonb, p_overall integer) RETURNS integer
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  -- The paper's number of the question at place p_overall (from 1) of a published version: the numbers run on through the whole exam (one number per
  -- question of a version) from the first number of its first section (TOPIK I reading alone: 31..70). A version published before first_number counts from 1.
  select p_overall + coalesce((
    select (s ->> 'first_number')::integer - 1
    from jsonb_array_elements(p_snapshot -> 'sections') with ordinality as x(s, n)
    order by x.n
    limit 1), 0)
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_paper_number(p_snapshot jsonb, p_overall integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_paper_number(p_snapshot jsonb, p_overall integer) is '
domain: exams
primary_entity: paper_number
purpose: The number the paper prints on the question at a place of a published version
reads: none
writes: none
access: internal
sync_impact: none
';
