CREATE OR REPLACE FUNCTION public.fc_exams_normalize_text(p_text text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$ select lower(regexp_replace(btrim(normalize(coalesce(p_text, ''), NFC)), '\s+', ' ', 'g')) $$;

REVOKE ALL ON FUNCTION public.fc_exams_normalize_text(p_text text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_normalize_text(p_text text) is '
domain: exams
primary_entity: text
purpose: Normalize text
reads: none
writes: none
access: internal
sync_impact: none
';
