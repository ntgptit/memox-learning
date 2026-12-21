CREATE OR REPLACE FUNCTION public.fc_exams_list_writing_prompts(p_format_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'formatId', p.format_id, 'taskNumber', p.task_number, 'title', p.title, 'prompt', p.prompt,
      'chartData', p.chart_data, 'minChars', p.min_chars, 'maxChars', p.max_chars,
      'sampleBand5', p.sample_band_5, 'sampleBand6', p.sample_band_6, 'createdAt', p.created_at
    ) order by p.task_number, p.created_at, p.id)
    from public.exam_writing_prompts p
    where p.published and (p_format_id is null or p.format_id = p_format_id)
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_writing_prompts(p_format_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_writing_prompts(p_format_id uuid) TO authenticated;

comment on function public.fc_exams_list_writing_prompts(p_format_id uuid) is '
domain: exams
primary_entity: writing_prompt
purpose: List the published TOPIK II writing prompts, optionally of one exam format
reads: exam_writing_prompts
writes: none
access: authenticated
sync_impact: none
';
