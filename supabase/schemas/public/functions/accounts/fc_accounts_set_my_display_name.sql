CREATE OR REPLACE FUNCTION public.fc_accounts_set_my_display_name(p_name text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_name text := btrim(coalesce(p_name, ''));
begin
  perform public.fc_accounts_assert_signed_in();
  if char_length(v_name) not between 1 and 60 then
    raise exception 'a display name has 1 to 60 characters' using errcode = '23514';
  end if;
  insert into public.user_profiles (user_id, display_name) values ((select auth.uid()), v_name)
  on conflict (user_id) do update set display_name = excluded.display_name, updated_at = now();
  return jsonb_build_object('display_name', v_name);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_set_my_display_name(p_name text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_set_my_display_name(p_name text) TO authenticated;

comment on function public.fc_accounts_set_my_display_name(p_name text) is '
domain: accounts
primary_entity: my_display_name
purpose: Set my display name
reads: none
writes: none
access: authenticated
sync_impact: none
';
