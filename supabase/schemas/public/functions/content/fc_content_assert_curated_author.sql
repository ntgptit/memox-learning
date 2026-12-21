CREATE OR REPLACE FUNCTION public.fc_content_assert_curated_author() RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('curated.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_assert_curated_author() FROM PUBLIC, anon, authenticated;

comment on function public.fc_content_assert_curated_author() is '
domain: content
primary_entity: curated_author
purpose: Assert curated author
reads: none
writes: none
access: internal
sync_impact: none
';
