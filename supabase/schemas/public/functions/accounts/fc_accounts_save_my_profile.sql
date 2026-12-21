CREATE OR REPLACE FUNCTION public.fc_accounts_save_my_profile(p_display_name text, p_native_language_id smallint, p_learning_goal text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v public.user_profiles;
begin
  perform public.fc_accounts_assert_signed_in();
  v := public.fc_accounts_normalize_profile(p_display_name, p_native_language_id, p_learning_goal);
  insert into public.user_profiles (user_id, display_name, native_language_id, learning_goal)
  values ((select auth.uid()), v.display_name, v.native_language_id, v.learning_goal)
  on conflict (user_id) do update
    set display_name = excluded.display_name,
        native_language_id = excluded.native_language_id,
        learning_goal = excluded.learning_goal,
        updated_at = now();
  return jsonb_build_object('display_name', v.display_name, 'native_language_id', v.native_language_id, 'learning_goal', v.learning_goal);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_save_my_profile(p_display_name text, p_native_language_id smallint, p_learning_goal text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_save_my_profile(p_display_name text, p_native_language_id smallint, p_learning_goal text) TO authenticated;

comment on function public.fc_accounts_save_my_profile(p_display_name text, p_native_language_id smallint, p_learning_goal text) is '
domain: accounts
primary_entity: my_profile
purpose: Save my profile
reads: none
writes: none
access: authenticated
sync_impact: none
';
