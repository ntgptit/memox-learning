CREATE OR REPLACE FUNCTION public.fc_accounts_update_user_profile(p_user uuid, p_display_name text, p_native_language_id smallint, p_learning_goal text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v public.user_profiles;
  v_before jsonb;
  v_after jsonb;
begin
  perform public.fc_accounts_assert_manage_account(p_user, 'users.edit');
  v := public.fc_accounts_normalize_profile(p_display_name, p_native_language_id, p_learning_goal);
  select jsonb_build_object('display_name', p.display_name, 'native_language_id', p.native_language_id, 'learning_goal', p.learning_goal)
  into v_before
  from public.user_profiles p where p.user_id = p_user;
  v_before := coalesce(v_before, jsonb_build_object('display_name', null, 'native_language_id', null, 'learning_goal', null));
  v_after := jsonb_build_object('display_name', v.display_name, 'native_language_id', v.native_language_id, 'learning_goal', v.learning_goal);
  if v_before = v_after then
    return;
  end if;
  insert into public.user_profiles (user_id, display_name, native_language_id, learning_goal)
  values (p_user, v.display_name, v.native_language_id, v.learning_goal)
  on conflict (user_id) do update
    set display_name = excluded.display_name,
        native_language_id = excluded.native_language_id,
        learning_goal = excluded.learning_goal,
        updated_at = now();
  perform public.fc_admin_write_audit('user.profile_updated', 'user', p_user::text, v_before, v_after);
end;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

REVOKE ALL ON FUNCTION public.fc_accounts_update_user_profile(p_user uuid, p_display_name text, p_native_language_id smallint, p_learning_goal text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_update_user_profile(p_user uuid, p_display_name text, p_native_language_id smallint, p_learning_goal text) TO authenticated;

comment on function public.fc_accounts_update_user_profile(p_user uuid, p_display_name text, p_native_language_id smallint, p_learning_goal text) is '
domain: accounts
primary_entity: user_profile
purpose: Update user profile
reads: user_profiles
writes: none
access: authenticated
sync_impact: none
';
