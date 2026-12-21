CREATE OR REPLACE FUNCTION public.fc_exams_delete_mistake_vault(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  delete from public.exam_mistake_vault m where m.id = p_id and m.user_id = (select auth.uid());
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_mistake_vault(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_delete_mistake_vault(p_id uuid) TO authenticated;

comment on function public.fc_exams_delete_mistake_vault(p_id uuid) is '
domain: exams
primary_entity: mistake_vault
purpose: Delete mistake vault entry
reads: exam_mistake_vault
writes: exam_mistake_vault
access: authenticated
sync_impact: exam_mistake_vault
';
