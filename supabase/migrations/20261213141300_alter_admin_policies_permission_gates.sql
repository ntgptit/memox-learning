-- P5 5a-2: three RLS policies ask for a permission instead of the admin role (design section 7.1, inventory "Policy RLS").
-- The two support policies on realtime.messages already go through fc_support_check_agent, which now asks for support.answer.
-- Rollback plan: alter each policy back to (select public.fc_accounts_check_admin()) (user_roles_select: own rows or that).

alter policy client_logs_admin_select on public.client_logs
  using ((select public.fc_accounts_check_permission('logs.view')));

alter policy roles_admin_select on public.roles
  using ((select public.fc_accounts_check_permission('users.view')));

alter policy user_roles_select on public.user_roles
  using ((user_id = (select auth.uid())) or (select public.fc_accounts_check_permission('users.view')));
