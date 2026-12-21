CREATE OR REPLACE FUNCTION public.fc_exams_get_grace() RETURNS interval
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$ select interval '10 seconds' $$;

REVOKE ALL ON FUNCTION public.fc_exams_get_grace() FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_grace() is '
domain: exams
primary_entity: grace
purpose: Get grace
reads: none
writes: none
access: internal
sync_impact: none
';
