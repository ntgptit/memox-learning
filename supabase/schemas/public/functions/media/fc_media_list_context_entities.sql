CREATE OR REPLACE FUNCTION public.fc_media_list_context_entities(
  p_module text DEFAULT NULL::text,
  p_search text DEFAULT NULL::text
) RETURNS TABLE(
  module text,
  entity_type text,
  entity_id uuid,
  label text,
  sublabel text,
  media_count bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
declare
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_permission('media.manage');
  if p_module is not null and p_module not in ('exams', 'stories', 'ebooks', 'curated', 'shared') then
    raise exception 'unknown module' using errcode = '22023';
  end if;

  return query
  with all_entities as (
    select
      'exams'::text as module,
      'exam'::text as entity_type,
      e.id as entity_id,
      e.title as label,
      e.code as sublabel
    from public.exams e
    where e.owner_user_id is null and e.owner_org_id is null
      and (p_module is null or p_module = 'exams')

    union all

    select
      'stories'::text as module,
      'story'::text as entity_type,
      s.id as entity_id,
      s.title as label,
      s.status as sublabel
    from public.stories s
    where s.deleted_at is null
      and (p_module is null or p_module = 'stories')

    union all

    select
      'stories'::text as module,
      'story_chapter'::text as entity_type,
      c.id as entity_id,
      s.title || ' · ' || c.title as label,
      c.status as sublabel
    from public.story_chapters c
    join public.stories s on s.id = c.story_id
    where c.deleted_at is null and s.deleted_at is null
      and (p_module is null or p_module = 'stories')

    union all

    select
      'ebooks'::text as module,
      'ebook'::text as entity_type,
      eb.id as entity_id,
      eb.title as label,
      eb.status as sublabel
    from public.ebooks eb
    where eb.deleted_at is null
      and (p_module is null or p_module = 'ebooks')

    union all

    select
      'ebooks'::text as module,
      'ebook_chapter'::text as entity_type,
      c.id as entity_id,
      eb.title || ' · ' || c.title as label,
      c.status as sublabel
    from public.ebook_chapters c
    join public.ebooks eb on eb.id = c.ebook_id
    where c.deleted_at is null and eb.deleted_at is null
      and (p_module is null or p_module = 'ebooks')

    union all

    select
      'curated'::text as module,
      'curated_deck'::text as entity_type,
      d.id as entity_id,
      coalesce(nullif(d.first_name, ''), d.second_name) as label,
      d.status as sublabel
    from public.curated_decks d
    where d.parent_id is null
      and (p_module is null or p_module = 'curated')
  ),
  counts as (
    select
      x.entity_type,
      x.entity_id,
      count(distinct x.asset_id)::bigint as media_count
    from (
      select a.context_entity_type as entity_type, a.context_entity_id as entity_id, a.id as asset_id
      from public.media_assets a
      where a.owner_user_id is null and a.owner_org_id is null and a.purpose is null
        and a.context_entity_type is not null and a.context_entity_id is not null
      union
      select u.entity_type, u.entity_id, u.media_asset_id as asset_id
      from private.fc_media_list_asset_usages_internal(null) u
    ) x
    group by x.entity_type, x.entity_id
  )
  select
    e.module,
    e.entity_type,
    e.entity_id,
    e.label,
    e.sublabel,
    coalesce(c.media_count, 0)::bigint as media_count
  from all_entities e
  left join counts c on c.entity_type = e.entity_type and c.entity_id = e.entity_id
  where coalesce(p_search, '') = '' or e.label ilike v_like or coalesce(e.sublabel, '') ilike v_like
  order by e.module, e.entity_type, lower(e.label)
  limit 200;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_list_context_entities(p_module text, p_search text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_list_context_entities(p_module text, p_search text) TO authenticated;

comment on function public.fc_media_list_context_entities(p_module text, p_search text) is '
domain: media
primary_entity: media_context_entities
purpose: List selectable module entities (exams, stories, ebooks, chapters, curated decks) with media counts for Admin media filtering and upload context
reads: exams, stories, story_chapters, ebooks, ebook_chapters, curated_decks, media_assets, media_asset_usages
writes: none
access: authenticated
sync_impact: none
';
