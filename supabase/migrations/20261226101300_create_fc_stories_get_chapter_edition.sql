-- One chapter in one language for reading online (docs/product/features/stories-editions.md STY-103, section 6).
-- Rollback plan: drop function public.fc_stories_get_chapter_edition(uuid, smallint).

CREATE OR REPLACE FUNCTION public.fc_stories_get_chapter_edition(p_chapter_id uuid, p_language_id smallint) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_edition jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'sign in to read stories' using errcode = '42501';
  end if;
  -- STY-103: the asked language when readers see it, else the original. The row has the shape the story_reading stream syncs.
  select jsonb_build_object('chapter_id', e.chapter_id, 'story_id', e.story_id, 'language_id', e.language_id,
    'document', e.document, 'updated_at', e.updated_at) into v_edition
  from public.story_chapter_editions e join public.story_chapters c on c.id = e.chapter_id join public.stories s on s.id = c.story_id
  where e.chapter_id = p_chapter_id and c.is_visible
  order by (e.language_id = p_language_id) desc nulls last, (e.language_id = s.text_language_id) desc
  limit 1;
  -- A draft, hidden or deleted chapter reads as unknown: its existence is not revealed (AC-ST11).
  if v_edition is null then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  return v_edition;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_get_chapter_edition(p_chapter_id uuid, p_language_id smallint) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_get_chapter_edition(p_chapter_id uuid, p_language_id smallint) TO authenticated;

comment on function public.fc_stories_get_chapter_edition(p_chapter_id uuid, p_language_id smallint) is '
domain: stories
primary_entity: story_chapter_edition
purpose: One visible chapter in one language as its edition row, for reading online a story that is not in the library (STY-103); a language readers do not see gives the original
reads: stories, story_chapters, story_chapter_editions
writes: none
access: authenticated
sync_impact: none
';
