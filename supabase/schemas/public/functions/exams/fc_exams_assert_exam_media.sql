CREATE OR REPLACE FUNCTION public.fc_exams_assert_exam_media(p_exam uuid, p_media uuid, p_kind text) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if p_media is null then
    return;
  end if;
  if public.fc_exams_check_personal(p_exam) then
    perform public.fc_media_assert_my_media(p_media);
  elsif not exists (select 1 from public.media_assets where id = p_media and owner_user_id is null) then
    raise exception 'unknown media' using errcode = '23503';
  end if;
  if not exists (select 1 from public.media_assets where id = p_media and kind = p_kind) then
    raise exception 'the file must be of kind %', p_kind using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_exam_media(p_exam uuid, p_media uuid, p_kind text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_exam_media(p_exam uuid, p_media uuid, p_kind text) is '
domain: exams
primary_entity: exam_media
purpose: Assert exam media
reads: media_assets
writes: none
access: internal
sync_impact: none
';
