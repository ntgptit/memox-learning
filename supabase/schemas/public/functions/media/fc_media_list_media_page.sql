CREATE OR REPLACE FUNCTION public.fc_media_list_media_page(
  p_search text DEFAULT NULL::text,
  p_kind text DEFAULT NULL::text,
  p_state text DEFAULT NULL::text,
  p_sort text DEFAULT 'created_desc'::text,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_module text DEFAULT NULL::text,
  p_entity_type text DEFAULT NULL::text,
  p_entity_id uuid DEFAULT NULL::uuid,
  p_usage text DEFAULT NULL::text
) RETURNS TABLE(
  id uuid,
  object_path text,
  kind text,
  mime_type text,
  size_bytes bigint,
  original_name text,
  status text,
  created_at timestamp with time zone,
  module text,
  context_entity_type text,
  context_entity_id uuid,
  context_entity_label text,
  usage_count integer,
  published_usage_count integer,
  total bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
declare
  v_sort text := coalesce(p_sort, 'created_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_permission('media.manage');
  if v_sort not in ('created_asc', 'created_desc', 'name_asc', 'name_desc', 'size_asc', 'size_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('draft', 'published') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  if p_module is not null and p_module not in ('unclassified', 'exams', 'stories', 'ebooks', 'curated', 'shared') then
    raise exception 'unknown module' using errcode = '22023';
  end if;
  if (p_entity_type is null) <> (p_entity_id is null) then
    raise exception 'entity type and entity id must be set together' using errcode = '22023';
  end if;
  if p_usage is not null and p_usage not in ('unused', 'in_draft', 'in_use') then
    raise exception 'unknown usage filter' using errcode = '22023';
  end if;

  return query
  with usage_stats as (
    select
      u.media_asset_id,
      count(*)::integer as usage_count,
      count(*) filter (where u.usage_state in ('published', 'historical'))::integer as published_usage_count
    from private.fc_media_list_asset_usages_internal(null) u
    group by u.media_asset_id
  ),
  filtered as (
    select
      a.id,
      a.object_path,
      a.kind::text as kind,
      a.mime_type,
      a.size_bytes::bigint as size_bytes,
      a.original_name,
      a.status::text as status,
      a.created_at,
      a.module,
      a.context_entity_type,
      a.context_entity_id,
      case a.context_entity_type
        when 'exam' then (select e.title from public.exams e where e.id = a.context_entity_id)
        when 'story' then (select s.title from public.stories s where s.id = a.context_entity_id)
        when 'story_chapter' then (
          select s.title || ' · ' || c.title
          from public.story_chapters c
          join public.stories s on s.id = c.story_id
          where c.id = a.context_entity_id
        )
        when 'ebook' then (select eb.title from public.ebooks eb where eb.id = a.context_entity_id)
        when 'ebook_chapter' then (
          select eb.title || ' · ' || c.title
          from public.ebook_chapters c
          join public.ebooks eb on eb.id = c.ebook_id
          where c.id = a.context_entity_id
        )
        when 'curated_deck' then (
          select coalesce(nullif(d.first_name, ''), d.second_name)
          from public.curated_decks d
          where d.id = a.context_entity_id
        )
        else null
      end as context_entity_label,
      coalesce(us.usage_count, 0)::integer as usage_count,
      coalesce(us.published_usage_count, 0)::integer as published_usage_count
    from public.media_assets a
    left join usage_stats us on us.media_asset_id = a.id
    where a.owner_user_id is null
      and a.owner_org_id is null
      and a.purpose is null
      and (coalesce(p_search, '') = '' or a.original_name ilike v_like)
      and (p_kind is null or a.kind::text = p_kind)
      and (p_state is null or a.status::text = p_state)
      and (
        p_module is null
        or (p_module = 'unclassified' and a.module is null)
        or (p_module <> 'unclassified' and a.module = p_module)
      )
      and (
        p_entity_id is null
        or (a.context_entity_type = p_entity_type and a.context_entity_id = p_entity_id)
        or exists (
          select 1
          from private.fc_media_list_asset_usages_internal(a.id) u
          where u.entity_type = p_entity_type and u.entity_id = p_entity_id
        )
      )
      and (
        p_usage is null
        or (p_usage = 'unused' and coalesce(us.usage_count, 0) = 0)
        or (p_usage = 'in_draft' and coalesce(us.usage_count, 0) > 0 and coalesce(us.published_usage_count, 0) = 0)
        or (p_usage = 'in_use' and coalesce(us.published_usage_count, 0) > 0)
      )
  )
  select
    f.id,
    f.object_path,
    f.kind,
    f.mime_type,
    f.size_bytes,
    f.original_name,
    f.status,
    f.created_at,
    f.module,
    f.context_entity_type,
    f.context_entity_id,
    f.context_entity_label,
    f.usage_count,
    f.published_usage_count,
    count(*) over () as total
  from filtered f
  order by
    case when v_sort = 'created_asc' then f.created_at end asc,
    case when v_sort = 'name_asc' then lower(f.original_name) end asc,
    case when v_sort = 'name_desc' then lower(f.original_name) end desc,
    case when v_sort = 'size_asc' then f.size_bytes end asc,
    case when v_sort = 'size_desc' then f.size_bytes end desc,
    f.created_at desc, f.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer, p_module text, p_entity_type text, p_entity_id uuid, p_usage text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer, p_module text, p_entity_type text, p_entity_id uuid, p_usage text) TO authenticated;

comment on function public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer, p_module text, p_entity_type text, p_entity_id uuid, p_usage text) is '
domain: media
primary_entity: media
purpose: List system library files a page at a time with SQL-level search, kind, state, module, entity and usage filters plus live usage counts
reads: media_assets, exams, stories, story_chapters, ebooks, ebook_chapters, curated_decks, exam_versions, exam_attempts, exam_items, question_groups, questions, question_options, story_paragraphs, ebook_series, ebook_chapter_revisions, ebook_chapter_drafts, ebook_audio_tracks, user_ebook_answers, media_asset_usages
writes: none
access: authenticated
sync_impact: none
';
