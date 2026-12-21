-- Admin deletes a draft frame no exam uses (P4 design §6.2). Rollback: drop function public.fc_exams_delete_frame(uuid).

CREATE OR REPLACE FUNCTION public.fc_exams_delete_frame(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_frame public.exam_blueprints;
  v_before jsonb;
begin
  perform public.fc_accounts_assert_admin_role();
  select * into v_frame from public.exam_blueprints where id = p_id for update;
  if not found then
    raise exception 'unknown frame' using errcode = '22023';
  end if;
  if v_frame.status <> 'draft'
    or exists (select 1 from public.exams where blueprint_id = p_id)
    or exists (select 1 from public.exam_versions where blueprint_id = p_id) then
    raise exception 'only a draft frame no exam uses is deleted; retire an active one' using errcode = '23514';
  end if;
  v_before := public.fc_exams_get_frame_snapshot(p_id);
  delete from public.exam_blueprints where id = p_id;
  perform public.fc_admin_write_audit('exam.frame_deleted', 'exam_blueprint', p_id::text, v_before, null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_frame(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_delete_frame(p_id uuid) TO authenticated;

comment on function public.fc_exams_delete_frame(p_id uuid) is '
domain: exams
primary_entity: frame
purpose: Admin deletes a draft frame no exam uses, with its section, template groups and scale
reads: exam_blueprints, exams, exam_versions
writes: exam_blueprints, exam_blueprint_sections, exam_blueprint_groups, exam_scoring_scales, exam_scoring_bands, admin_audit_logs
access: authenticated
sync_impact: none
';
