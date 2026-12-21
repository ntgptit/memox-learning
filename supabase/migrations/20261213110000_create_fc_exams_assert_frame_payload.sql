-- Checks the sheet of a frame before it is written (TPK-BPR-03, P4 design §6.2). Rollback: drop function public.fc_exams_assert_frame_payload(jsonb).

CREATE OR REPLACE FUNCTION public.fc_exams_assert_frame_payload(p_frame jsonb) RETURNS void
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $$
declare
  v_count integer;
  v_score integer;
  v_bands jsonb := p_frame -> 'bands';
  v_points jsonb := p_frame -> 'points';
begin
  if p_frame is null or jsonb_typeof(p_frame) <> 'object' then
    raise exception 'a frame is an object' using errcode = '22023';
  end if;
  -- Whole numbers within the bounds of the table checks; a string or a fraction is a wrong shape, not a number to coerce.
  if exists (
    select 1 from (values ('question_count', 1, 500), ('duration_seconds', 1, 86400), ('max_score', 1, 10000), ('first_number', 1, 1000)) as f(key, low, high)
    where case when jsonb_typeof(p_frame -> f.key) = 'number'
      then (p_frame ->> f.key)::numeric <> trunc((p_frame ->> f.key)::numeric) or (p_frame ->> f.key)::numeric not between f.low and f.high
      else true end
  ) then
    raise exception 'question count 1-500, seconds 1-86400, score 1-10000 and first number 1-1000, as whole numbers' using errcode = '22023';
  end if;
  if (coalesce(jsonb_typeof(p_frame -> 'edition'), 'null') <> 'null' and (jsonb_typeof(p_frame -> 'edition') is distinct from 'string' or char_length(btrim(p_frame ->> 'edition')) not between 1 and 40))
    or (coalesce(jsonb_typeof(p_frame -> 'regulation_note'), 'null') <> 'null' and (jsonb_typeof(p_frame -> 'regulation_note') is distinct from 'string' or char_length(p_frame ->> 'regulation_note') > 500))
    or (coalesce(jsonb_typeof(p_frame -> 'effective_from'), 'null') <> 'null' and (jsonb_typeof(p_frame -> 'effective_from') is distinct from 'string' or (p_frame ->> 'effective_from') !~ '^\d{4}-\d{2}-\d{2}$')) then
    raise exception 'the edition is 1-40 characters or none, the note at most 500 characters or none, the date YYYY-MM-DD or none' using errcode = '22023';
  end if;
  -- A date of the right shape that does not exist (2027-02-30) is a wrong sheet too, not a server error.
  if coalesce(jsonb_typeof(p_frame -> 'effective_from'), 'null') <> 'null' then
    begin
      perform (p_frame ->> 'effective_from')::date;
    exception when others then
      raise exception 'the date % does not exist', p_frame ->> 'effective_from' using errcode = '22023';
    end;
  end if;
  v_count := (p_frame ->> 'question_count')::integer;
  v_score := (p_frame ->> 'max_score')::integer;
  if coalesce(jsonb_typeof(v_points), 'null') <> 'null' then
    if jsonb_typeof(v_points) <> 'array' then
      raise exception 'the points are a list' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(v_points) x where x::text !~ '^\d{1,5}$') then
      raise exception 'the points are whole numbers' using errcode = '22023';
    end if;
    if jsonb_array_length(v_points) <> v_count or exists (select 1 from jsonb_array_elements(v_points) x where x::text::integer < 1)
      or (select sum(x::text::integer) from jsonb_array_elements(v_points) x) <> v_score then
      raise exception 'one point value of at least 1 per question, adding up to the score' using errcode = '23514';
    end if;
  end if;
  if jsonb_typeof(v_bands) is distinct from 'array' or jsonb_array_length(v_bands) = 0 or exists (
    select 1 from jsonb_array_elements(v_bands) x
    where case when jsonb_typeof(x) = 'object' and jsonb_typeof(x -> 'level') = 'number' and jsonb_typeof(x -> 'min_total') = 'number'
        and (x ->> 'level') ~ '^\d{1,2}$' and (x ->> 'min_total') ~ '^\d{1,5}$'
      then (x ->> 'level')::integer > 20
      else true end
  ) then
    raise exception 'the scale is one band or more of a level 0-20 and a lowest score of 0 or more' using errcode = '22023';
  end if;
  -- TPK-BPR-03: the scale starts at 0, each higher level needs a higher score, and no level needs more than the exam has.
  if exists (
    select 1 from (
      select (x ->> 'level')::integer as level, (x ->> 'min_total')::integer as min_total,
        lag((x ->> 'min_total')::integer) over (order by (x ->> 'level')::integer) as below,
        lag((x ->> 'level')::integer) over (order by (x ->> 'level')::integer) as below_level,
        row_number() over (order by (x ->> 'level')::integer) as rank
      from jsonb_array_elements(v_bands) x
    ) b
    where (b.rank = 1 and b.min_total <> 0) or b.min_total <= b.below or b.level = b.below_level or b.min_total > v_score
  ) then
    raise exception 'the scale starts at 0 points, a higher level needs more points, and no level needs more than the score' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_frame_payload(p_frame jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_frame_payload(p_frame jsonb) is '
domain: exams
primary_entity: frame
purpose: Check the sheet of a frame (section numbers, points per question, scoring bands; TPK-BPR-03) before it is written
reads: none
writes: none
access: internal
sync_impact: none
';
