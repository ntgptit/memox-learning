CREATE OR REPLACE FUNCTION public.fc_classes_leave_class(p_class uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  if exists (select 1 from public.classes where id = p_class and archived_at is not null) then
    raise exception 'the class is archived' using errcode = '23514';
  end if;
  perform public.fc_classes_end_class_membership(p_class, (select auth.uid()));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_leave_class(p_class uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_leave_class(p_class uuid) TO authenticated;

comment on function public.fc_classes_leave_class(p_class uuid) is '
domain: classes
primary_entity: class
purpose: Leave class
reads: classes
writes: none
access: authenticated
sync_impact: none
';
