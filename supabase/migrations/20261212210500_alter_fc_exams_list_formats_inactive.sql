-- The learners' format list keeps a format taken out of use while it has published exams (TPK-BPR-05, P4 decision 2). Rollback: add back where f.active.

CREATE OR REPLACE FUNCTION public.fc_exams_list_formats() RETURNS TABLE(id uuid, code text, delivery text, name text, skills text[], level_min integer, level_max integer, exam_count bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return query
  select f.id, f.code, f.delivery, f.name,
    (
      select array_agg(s.skill order by s.first_position)
      from (
        select x.skill, min(x.position) as first_position
        from public.exam_blueprint_sections x
        where x.blueprint_id in (select v.blueprint_id from public.exam_versions v join public.exam_blueprints b on b.id = v.blueprint_id where v.unpublished_at is null and b.format_id = f.id)
        group by x.skill
      ) s
    ),
    l.level_min, l.level_max, o.exam_count
  from public.exam_formats f
  join lateral (
    select count(*) as exam_count
    from public.exam_versions v join public.exam_blueprints b on b.id = v.blueprint_id
    where v.unpublished_at is null and b.format_id = f.id
  ) o on o.exam_count > 0
  left join lateral (
    select min(x.level) filter (where x.level > 0) as level_min, max(x.level) filter (where x.level > 0) as level_max
    from public.exam_scoring_bands x
    where x.scale_id in (select v.scale_id from public.exam_versions v join public.exam_blueprints b on b.id = v.blueprint_id where v.unpublished_at is null and b.format_id = f.id)
  ) l on true
  order by f.code, f.delivery;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_formats() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_formats() TO authenticated;

comment on function public.fc_exams_list_formats() is '
domain: exams
primary_entity: formats
purpose: List formats
reads: exam_blueprint_sections, exam_versions, exam_blueprints, exam_formats, exam_scoring_bands
writes: none
access: authenticated
sync_impact: none
';
