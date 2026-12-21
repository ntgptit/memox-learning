CREATE OR REPLACE FUNCTION public.fc_classes_check_create_class() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.fc_accounts_check_permission('teach.personal')
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_create_class() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_check_create_class() TO authenticated;

comment on function public.fc_classes_check_create_class() is '
domain: classes
primary_entity: create_class
purpose: Check create class
reads: none
writes: none
access: authenticated
sync_impact: none
';
