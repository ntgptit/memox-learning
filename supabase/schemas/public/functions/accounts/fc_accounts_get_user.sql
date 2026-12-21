CREATE OR REPLACE FUNCTION public.fc_accounts_get_user(p_user uuid) RETURNS TABLE(id uuid, email text, display_name text, native_language_id smallint, learning_goal text, created_at timestamp with time zone, last_sign_in_at timestamp with time zone, status text, roles text[], is_super_admin boolean, deactivated_at timestamp with time zone, deactivation_reason text, deck_count bigint, card_count bigint, session_count bigint, last_study_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('users.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query
  select
    u.id,
    u.email::text,
    p.display_name,
    p.native_language_id,
    p.learning_goal,
    u.created_at,
    u.last_sign_in_at,
    case
      when d.user_id is not null then 'deactivated'
      when u.email_confirmed_at is null then 'unconfirmed'
      else 'active'
    end,
    coalesce((select array_agg(r.role_code order by r.role_code) from public.user_roles r where r.user_id = u.id), '{}'::text[]),
    exists (select 1 from public.user_roles o where o.user_id = u.id and o.role_code = 'super_admin'),
    d.deactivated_at,
    d.reason,
    (select count(*) from public.decks x where x.owner_id = u.id),
    (select count(*) from public.cards x where x.owner_id = u.id),
    (select count(*) from public.study_sessions x where x.owner_id = u.id),
    (select max(x.started_at) from public.study_sessions x where x.owner_id = u.id)
  from auth.users u
  left join public.deactivated_accounts d on d.user_id = u.id
  left join public.user_profiles p on p.user_id = u.id
  where u.id = p_user;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_user(p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_get_user(p_user uuid) TO authenticated;

comment on function public.fc_accounts_get_user(p_user uuid) is '
domain: accounts
primary_entity: user
purpose: Get user
reads: user_roles, decks, cards, study_sessions, auth.users, deactivated_accounts, user_profiles
writes: none
access: authenticated
sync_impact: none
';
