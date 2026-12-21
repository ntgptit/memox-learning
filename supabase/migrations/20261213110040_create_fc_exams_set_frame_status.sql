-- Admin activates or retires a frame; the newest active version replaces the one before (TPK-BPR-02, P4 design §6.2). Rollback: drop function public.fc_exams_set_frame_status(uuid, text).

CREATE OR REPLACE FUNCTION public.fc_exams_set_frame_status(p_id uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_frame public.exam_blueprints;
  v_section public.exam_blueprint_sections;
  v_replaced uuid[] := '{}';
begin
  perform public.fc_accounts_assert_admin_role();
  select * into v_frame from public.exam_blueprints where id = p_id for update;
  if not found then
    raise exception 'unknown frame' using errcode = '22023';
  end if;
  if v_frame.status = p_status then
    return;
  end if;
  if (v_frame.status, p_status) not in (('draft', 'active'), ('active', 'retired')) then
    raise exception 'a % frame cannot become %', v_frame.status, coalesce(p_status, 'nothing') using errcode = '23514';
  end if;
  if p_status = 'active' then
    select * into v_section from public.exam_blueprint_sections where blueprint_id = p_id and position = 1;
    perform public.fc_exams_assert_frame_payload(public.fc_exams_get_frame_snapshot(p_id));
    -- The new-exam flow only offers frames whose template groups cover the section in order.
    if v_section.id is null or not public.fc_exams_check_template_ranges(v_section.id) then
      raise exception 'the template groups of the frame must cover its questions in order before it is activated' using errcode = '23514';
    end if;
    -- One active frame per format, skill and edition: the newest replaces the ones before (TPK-BPR-02); exams made on them keep them.
    -- The format row is locked (after the frame, the order fc_exams_save_frame takes too) so that two activations of the same frame at once
    -- run one after the other and the second sees the first as active.
    perform 1 from public.exam_formats where id = v_frame.format_id for update;
    with replaced as (
      update public.exam_blueprints b set status = 'retired', updated_at = now()
      from public.exam_blueprint_sections s
      where s.blueprint_id = b.id and s.position = 1 and b.format_id = v_frame.format_id and b.status = 'active' and b.id <> p_id
        and s.skill = v_section.skill and b.edition is not distinct from v_frame.edition
      returning b.id
    )
    select coalesce(array_agg(id), '{}') into v_replaced from replaced;
  end if;
  update public.exam_blueprints set status = p_status, updated_at = now() where id = p_id;
  perform public.fc_admin_write_audit('exam.frame_status_changed', 'exam_blueprint', p_id::text,
    jsonb_build_object('status', v_frame.status), jsonb_build_object('status', p_status, 'replaced', to_jsonb(v_replaced)));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_set_frame_status(p_id uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_set_frame_status(p_id uuid, p_status text) TO authenticated;

comment on function public.fc_exams_set_frame_status(p_id uuid, p_status text) is '
domain: exams
primary_entity: frame
purpose: Admin activates a checked draft frame (it replaces the active one of the same format, skill and edition) or retires an active frame (TPK-BPR-02/03)
reads: exam_blueprints, exam_blueprint_sections, exam_blueprint_groups, exam_scoring_scales, exam_scoring_bands
writes: exam_blueprints, admin_audit_logs
access: authenticated
sync_impact: none
';
