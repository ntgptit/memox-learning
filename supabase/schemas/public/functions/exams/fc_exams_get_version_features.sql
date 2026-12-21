CREATE OR REPLACE FUNCTION public.fc_exams_get_version_features(p_version uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'explanations', exists (select 1 from public.exam_version_keys k, jsonb_each(k.keys) as e where k.version_id = v.id and btrim(coalesce(e.value ->> 'explanation', '')) <> ''),
    'transcripts', exists (select 1 from public.exam_version_transcripts t where t.version_id = v.id and t.transcripts <> '{}'::jsonb),
    'vocabulary_deck_id', (select d.id from public.exams e join public.curated_decks d on d.id = e.vocabulary_deck_id where e.id = v.exam_id and d.status = 'published')
  )
  from public.exam_versions v where v.id = p_version
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_version_features(p_version uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_version_features(p_version uuid) is '
domain: exams
primary_entity: version_features
purpose: Get version features
reads: exam_version_keys, exam_version_transcripts, exams, curated_decks, exam_versions
writes: none
access: internal
sync_impact: none
';
