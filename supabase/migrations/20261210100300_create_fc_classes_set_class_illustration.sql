-- Copy of supabase/schemas/public/functions/classes/fc_classes_set_class_illustration.sql (WBS 24.N5, ADR 0009): a teacher sets the picture of a class.
-- Rollback plan: drop function public.fc_classes_set_class_illustration(uuid, smallint) after the app stops calling it.

CREATE OR REPLACE FUNCTION public.fc_classes_set_class_illustration(p_class uuid, p_illustration_key smallint) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
begin
  -- The same gate as fc_classes_update_class: whoever manages the class; an archived class or a suspended organization is refused there.
  perform public.fc_classes_get_class_for_write(p_class, 'manage');
  -- null puts the class back on the picture its id points to; a key outside 1..30 is refused by classes_illustration_key_range_check.
  update public.classes set illustration_key = p_illustration_key, updated_at = now()
  where id = p_class returning * into v_class;
  return public.fc_classes_get_teacher_payload(v_class);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_set_class_illustration(p_class uuid, p_illustration_key smallint) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_set_class_illustration(p_class uuid, p_illustration_key smallint) TO authenticated;

comment on function public.fc_classes_set_class_illustration(p_class uuid, p_illustration_key smallint) is '
domain: classes
primary_entity: class_illustration
purpose: Set the picture of a class from the default set of 30 (null = the one its id points to; ADR 0009)
reads: classes
writes: classes
access: authenticated (manages the class)
sync_impact: none
';
