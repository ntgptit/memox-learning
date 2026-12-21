CREATE OR REPLACE FUNCTION public.fc_accounts_remove_my_avatar() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  delete from public.user_avatars where user_id = (select auth.uid()) returning asset_id into v_old;
  if v_old is not null then
    perform public.fc_media_drop_avatar_asset(v_old);
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_remove_my_avatar() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_remove_my_avatar() TO authenticated;

comment on function public.fc_accounts_remove_my_avatar() is '
domain: accounts
primary_entity: my_avatar
purpose: Remove my avatar
reads: user_avatars
writes: user_avatars
access: authenticated
sync_impact: none
';
