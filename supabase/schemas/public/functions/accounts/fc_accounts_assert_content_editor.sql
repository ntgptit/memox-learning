CREATE OR REPLACE FUNCTION public.fc_accounts_assert_content_editor() RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_content_editor()) then
    raise exception 'editor or admin role required' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_assert_content_editor() FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_assert_content_editor() is '
domain: accounts
primary_entity: content_editor
purpose: Assert content editor
reads: none
writes: none
access: internal
sync_impact: none
';
