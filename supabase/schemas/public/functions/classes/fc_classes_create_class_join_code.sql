CREATE OR REPLACE FUNCTION public.fc_classes_create_class_join_code() RETURNS text
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text;
begin
  loop
    v_bytes := uuid_send(gen_random_uuid());
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.classes where join_code = v_code);
  end loop;
  return v_code;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_create_class_join_code() FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_create_class_join_code() is '
domain: classes
primary_entity: class_join_code
purpose: Create class join code
reads: classes
writes: none
access: internal
sync_impact: none
';
