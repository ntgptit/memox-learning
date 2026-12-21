CREATE OR REPLACE FUNCTION private.fc_media_list_asset_usages_internal(p_asset_id uuid DEFAULT NULL::uuid)
RETURNS TABLE(
  media_asset_id uuid,
  module text,
  entity_type text,
  entity_id uuid,
  entity_label text,
  role text,
  usage_state text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  -- Exams: whole-exam audio
  select
    e.audio_media_id as media_asset_id,
    'exams'::text as module,
    'exam'::text as entity_type,
    e.id as entity_id,
    e.title as entity_label,
    'exam_audio'::text as role,
    case when e.status = 'published' and e.archived_at is null then 'published'::text else 'draft'::text end as usage_state
  from public.exams e
  join public.media_assets ma on ma.id = e.audio_media_id
  where e.audio_media_id is not null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or e.audio_media_id = p_asset_id)

  union all

  -- Exams: published or historical versions still reviewed by non-trial learner attempts
  select distinct
    u.asset_id as media_asset_id,
    'exams'::text as module,
    'exam'::text as entity_type,
    e.id as entity_id,
    e.title as entity_label,
    'exam_version'::text as role,
    case when v.unpublished_at is null then 'published'::text else 'historical'::text end as usage_state
  from public.exam_versions v
  cross join lateral unnest(v.media_ids) as u(asset_id)
  join public.exams e on e.id = v.exam_id
  join public.media_assets ma on ma.id = u.asset_id
  where not v.trial
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (v.unpublished_at is null or exists (
      select 1 from public.exam_attempts a where a.version_id = v.id and not a.trial
    ))
    and (p_asset_id is null or u.asset_id = p_asset_id)

  union all

  -- Exams: question groups / questions / options (mapped to exam when attached, else question_group)
  select distinct
    ref.asset_id as media_asset_id,
    'exams'::text as module,
    case when e.id is not null then 'exam'::text else 'question_group'::text end as entity_type,
    coalesce(e.id, ref.group_id) as entity_id,
    coalesce(e.title, nullif(left(btrim(g.body), 80), ''), g.skill) as entity_label,
    ref.role as role,
    case when e.status = 'published' and e.archived_at is null then 'published'::text else 'draft'::text end as usage_state
  from (
    select g1.id as group_id, g1.media_id as asset_id, 'group_media'::text as role
    from public.question_groups g1
    where g1.media_id is not null and g1.owner_user_id is null and g1.owner_org_id is null
    union all
    select q1.group_id, q1.media_id, 'question_media'::text
    from public.questions q1
    join public.question_groups g2 on g2.id = q1.group_id
    where q1.media_id is not null and g2.owner_user_id is null and g2.owner_org_id is null
    union all
    select q2.group_id, o1.media_id, 'option_media'::text
    from public.question_options o1
    join public.questions q2 on q2.id = o1.question_id
    join public.question_groups g3 on g3.id = q2.group_id
    where o1.media_id is not null and g3.owner_user_id is null and g3.owner_org_id is null
  ) ref
  join public.question_groups g on g.id = ref.group_id
  join public.media_assets ma on ma.id = ref.asset_id
  left join public.exam_items ei on ei.group_id = ref.group_id
  left join public.exams e on e.id = ei.exam_id and e.owner_user_id is null and e.owner_org_id is null
  where ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or ref.asset_id = p_asset_id)

  union all

  -- Stories: story covers
  select
    s.cover_asset_id as media_asset_id,
    'stories'::text as module,
    'story'::text as entity_type,
    s.id as entity_id,
    s.title as entity_label,
    'story_cover'::text as role,
    case when s.status = 'published' and s.deleted_at is null then 'published'::text else 'draft'::text end as usage_state
  from public.stories s
  join public.media_assets ma on ma.id = s.cover_asset_id
  where s.cover_asset_id is not null
    and s.deleted_at is null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or s.cover_asset_id = p_asset_id)

  union all

  -- Stories: chapter paragraph images
  select distinct
    p.asset_id as media_asset_id,
    'stories'::text as module,
    'story_chapter'::text as entity_type,
    c.id as entity_id,
    s.title || ' · ' || c.title as entity_label,
    'story_paragraph'::text as role,
    case
      when s.status = 'published' and s.deleted_at is null and c.status = 'published' and c.deleted_at is null then 'published'::text
      else 'draft'::text
    end as usage_state
  from public.story_paragraphs p
  join public.story_chapters c on c.id = p.chapter_id
  join public.stories s on s.id = c.story_id
  join public.media_assets ma on ma.id = p.asset_id
  where p.asset_id is not null
    and p.deleted_at is null and c.deleted_at is null and s.deleted_at is null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or p.asset_id = p_asset_id)

  union all

  -- Ebooks: series covers
  select
    es.cover_media_id as media_asset_id,
    'ebooks'::text as module,
    'ebook_series'::text as entity_type,
    es.id as entity_id,
    es.title as entity_label,
    'ebook_series_cover'::text as role,
    case when es.status = 'published' and es.deleted_at is null then 'published'::text else 'draft'::text end as usage_state
  from public.ebook_series es
  join public.media_assets ma on ma.id = es.cover_media_id
  where es.cover_media_id is not null
    and es.deleted_at is null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or es.cover_media_id = p_asset_id)

  union all

  -- Ebooks: book covers
  select
    eb.cover_media_id as media_asset_id,
    'ebooks'::text as module,
    'ebook'::text as entity_type,
    eb.id as entity_id,
    eb.title as entity_label,
    'ebook_cover'::text as role,
    case when eb.status = 'published' and eb.deleted_at is null then 'published'::text else 'draft'::text end as usage_state
  from public.ebooks eb
  join public.media_assets ma on ma.id = eb.cover_media_id
  where eb.cover_media_id is not null
    and eb.deleted_at is null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or eb.cover_media_id = p_asset_id)

  union all

  -- Ebooks: published or learner-answered historical chapter revisions
  select distinct
    u.asset_id as media_asset_id,
    'ebooks'::text as module,
    'ebook_chapter'::text as entity_type,
    c.id as entity_id,
    eb.title || ' · ' || c.title as entity_label,
    'ebook_chapter_revision'::text as role,
    case
      when c.published_revision_id = r.id and c.status = 'published' and c.deleted_at is null then 'published'::text
      else 'historical'::text
    end as usage_state
  from public.ebook_chapter_revisions r
  cross join lateral unnest(r.media_asset_ids) as u(asset_id)
  join public.ebook_chapters c on c.id = r.chapter_id
  join public.ebooks eb on eb.id = r.ebook_id
  join public.media_assets ma on ma.id = u.asset_id
  where ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (
      (c.published_revision_id = r.id and c.status = 'published' and c.deleted_at is null)
      or exists (select 1 from public.user_ebook_answers a where a.revision_id = r.id)
    )
    and (p_asset_id is null or u.asset_id = p_asset_id)

  union all

  -- Ebooks: server-only chapter drafts
  select distinct
    u.asset_id as media_asset_id,
    'ebooks'::text as module,
    'ebook_chapter'::text as entity_type,
    c.id as entity_id,
    eb.title || ' · ' || c.title as entity_label,
    'ebook_chapter_draft'::text as role,
    'draft'::text as usage_state
  from public.ebook_chapter_drafts d
  cross join lateral unnest(d.media_asset_ids) as u(asset_id)
  join public.ebook_chapters c on c.id = d.chapter_id
  join public.ebooks eb on eb.id = c.ebook_id
  join public.media_assets ma on ma.id = u.asset_id
  where c.deleted_at is null and eb.deleted_at is null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or u.asset_id = p_asset_id)

  union all

  -- Ebooks: plug-and-play audio track bindings
  select
    t.media_asset_id as media_asset_id,
    'ebooks'::text as module,
    case when t.chapter_id is not null then 'ebook_chapter'::text else 'ebook'::text end as entity_type,
    coalesce(t.chapter_id, t.ebook_id) as entity_id,
    case when c.id is not null then eb.title || ' · ' || c.title else eb.title end as entity_label,
    'ebook_audio_track'::text as role,
    case when t.status = 'published' then 'published'::text else 'draft'::text end as usage_state
  from public.ebook_audio_tracks t
  join public.ebooks eb on eb.id = t.ebook_id
  left join public.ebook_chapters c on c.id = t.chapter_id
  join public.media_assets ma on ma.id = t.media_asset_id
  where t.media_asset_id is not null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or t.media_asset_id = p_asset_id)

  union all

  -- Explicit usages registered by future domains (e.g. ebooks)
  select
    u.media_asset_id,
    u.module,
    u.entity_type,
    u.entity_id,
    u.entity_label,
    u.role,
    u.usage_state
  from public.media_asset_usages u
  join public.media_assets ma on ma.id = u.media_asset_id
  where ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or u.media_asset_id = p_asset_id);
$$;

REVOKE ALL ON FUNCTION private.fc_media_list_asset_usages_internal(p_asset_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_media_list_asset_usages_internal(p_asset_id uuid) is '
domain: media
primary_entity: media_asset_usages
purpose: Derive live N:N references of system media assets across exams, stories, ebooks and explicit usage rows
reads: media_assets, exams, exam_versions, exam_attempts, exam_items, question_groups, questions, question_options, stories, story_chapters, story_paragraphs, ebook_series, ebooks, ebook_chapters, ebook_chapter_revisions, ebook_chapter_drafts, ebook_audio_tracks, user_ebook_answers, media_asset_usages
writes: none
access: internal
sync_impact: none
';
