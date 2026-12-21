-- The form a word and a card front are compared in (WBS 21.9, stories.md STY-57).

CREATE OR REPLACE FUNCTION private.fc_stories_get_term_key(p_text text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    SET search_path TO ''
    AS $$
  -- STY-57: NFC, lower case, punctuation stripped at both ends; null when nothing is left.
  select nullif(regexp_replace(lower(normalize(btrim(coalesce(p_text, '')), NFC)), '^[^[:alnum:]]+|[^[:alnum:]]+$', '', 'g'), '')
$$;

REVOKE ALL ON FUNCTION private.fc_stories_get_term_key(p_text text) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_get_term_key(p_text text) is '
domain: stories
primary_entity: story_glossary_term
purpose: The form a word and a card front are compared in when a story is matched against its linked decks (STY-57)
reads: none
writes: none
access: internal
sync_impact: none
';
