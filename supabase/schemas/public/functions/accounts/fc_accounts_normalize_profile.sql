CREATE OR REPLACE FUNCTION public.fc_accounts_normalize_profile(p_display_name text, p_native_language_id smallint, p_learning_goal text) RETURNS public.user_profiles
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
declare
  v public.user_profiles;
begin
  v.display_name := btrim(coalesce(p_display_name, ''));
  v.native_language_id := p_native_language_id;
  v.learning_goal := nullif(btrim(coalesce(p_learning_goal, '')), '');
  if char_length(v.display_name) not between 1 and 60 or v.display_name ~ '[[:cntrl:]]' then
    raise exception 'a display name has 1 to 60 characters without control characters' using errcode = '23514';
  end if;
  if v.learning_goal is not null and v.learning_goal not in ('exam', 'travel', 'work', 'study', 'hobby') then
    raise exception 'unknown learning goal' using errcode = '22023';
  end if;
  if v.native_language_id is not null and not exists (select 1 from public.languages l where l.id = v.native_language_id and l.kind = 'language') then
    raise exception 'unknown language' using errcode = '22023';
  end if;
  return v;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_normalize_profile(p_display_name text, p_native_language_id smallint, p_learning_goal text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_normalize_profile(p_display_name text, p_native_language_id smallint, p_learning_goal text) is '
domain: accounts
primary_entity: profile
purpose: Normalize profile
reads: languages
writes: none
access: internal
sync_impact: none
';
