-- Update TOPIK II (PBT) single-skill scoring bands from equal 1/3 scaling (40/50/63/77)
-- to realistic skill-weighted targets accounting for lower Writing averages:
--   Listening (듣기): level 3 = 55, level 4 = 65, level 5 = 75, level 6 = 85
--   Reading   (읽기): level 3 = 50, level 4 = 60, level 5 = 75, level 6 = 85
-- Applies to all single-section TOPIK II PBT blueprints (both edition 83– and 35–64) with max_score = 100.
-- Historical exam_results.level rows are preserved; new attempts and the level ruler use the updated bands.
-- Rollback: restore (3, 40), (4, 50), (5, 63), (6, 77) for the same scale_ids.

do $$
declare
  v_scale record;
begin
  for v_scale in
    select s.id as scale_id, sec.skill
    from public.exam_scoring_scales s
    join public.exam_blueprints b on b.id = s.blueprint_id
    join public.exam_formats f on f.id = b.format_id
    join public.exam_blueprint_sections sec on sec.blueprint_id = b.id
    where f.code = 'topik-ii'
      and f.delivery = 'pbt'
      and sec.skill in ('listening', 'reading')
      and sec.max_score = 100
      and (select count(*) from public.exam_blueprint_sections x where x.blueprint_id = b.id) = 1
  loop
    delete from public.exam_scoring_bands
    where scale_id = v_scale.scale_id
      and level in (3, 4, 5, 6);

    if v_scale.skill = 'listening' then
      insert into public.exam_scoring_bands (scale_id, level, min_total)
      values
        (v_scale.scale_id, 3, 55),
        (v_scale.scale_id, 4, 65),
        (v_scale.scale_id, 5, 75),
        (v_scale.scale_id, 6, 85);
    elsif v_scale.skill = 'reading' then
      insert into public.exam_scoring_bands (scale_id, level, min_total)
      values
        (v_scale.scale_id, 3, 50),
        (v_scale.scale_id, 4, 60),
        (v_scale.scale_id, 5, 75),
        (v_scale.scale_id, 6, 85);
    end if;
  end loop;
end;
$$;
