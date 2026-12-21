-- Create fc_support_check_agent (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/support/fc_support_check_agent.sql.
CREATE OR REPLACE FUNCTION public.fc_support_check_agent() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select public.fc_accounts_check_admin()), false)
$$;

REVOKE ALL ON FUNCTION public.fc_support_check_agent() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_check_agent() TO authenticated;

comment on function public.fc_support_check_agent() is '
domain: support
primary_entity: agent
purpose: True when the caller may read and answer every support conversation (admin or super_admin)
reads: user_roles
writes: none
access: authenticated
sync_impact: none
';
