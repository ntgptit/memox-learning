CREATE OR REPLACE FUNCTION public.fc_exams_assert_audio_mode(p_skill text, p_mode text) RETURNS void
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $$
begin
  if p_skill = 'listening' and p_mode is null then
    raise exception 'a listening exam needs an audio mode' using errcode = '23514';
  end if;
  if p_skill <> 'listening' and p_mode is not null then
    raise exception 'only a listening exam has audio' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_audio_mode(p_skill text, p_mode text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_audio_mode(p_skill text, p_mode text) is '
domain: exams
primary_entity: audio_mode
purpose: Assert audio mode
reads: none
writes: none
access: internal
sync_impact: none
';
