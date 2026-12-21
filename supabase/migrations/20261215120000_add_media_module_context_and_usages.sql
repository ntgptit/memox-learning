-- EB12 (WBS-EBK-MED-01/02/03): System media organization by module & entity context + N:N usage tracking.
-- Strictly scoped to system library assets (owner_user_id IS NULL AND owner_org_id IS NULL AND purpose IS NULL).
-- Personal, organization and avatar assets are explicitly excluded by table constraints and RPC guards.
-- Routines updated/added in supabase/schemas/:
--   private.fc_media_list_asset_usages_internal
--   public.fc_media_begin_upload
--   public.fc_media_complete_upload
--   public.fc_media_list_media_page
--   public.fc_media_get_asset_usages
--   public.fc_media_list_context_entities
--   public.fc_media_update_asset_context

ALTER TABLE public.media_uploads
  ADD COLUMN IF NOT EXISTS module text,
  ADD COLUMN IF NOT EXISTS context_entity_type text,
  ADD COLUMN IF NOT EXISTS context_entity_id uuid;

ALTER TABLE public.media_uploads
  DROP CONSTRAINT IF EXISTS media_uploads_module_check,
  DROP CONSTRAINT IF EXISTS media_uploads_context_entity_pair_check,
  DROP CONSTRAINT IF EXISTS media_uploads_context_entity_matches_module_check,
  DROP CONSTRAINT IF EXISTS media_uploads_context_system_only_check;

ALTER TABLE public.media_uploads
  ADD CONSTRAINT media_uploads_module_check CHECK (
    module IS NULL OR module = ANY (ARRAY['exams'::text, 'stories'::text, 'ebooks'::text, 'curated'::text, 'shared'::text])
  ),
  ADD CONSTRAINT media_uploads_context_entity_pair_check CHECK (
    (context_entity_type IS NULL) = (context_entity_id IS NULL)
  ),
  ADD CONSTRAINT media_uploads_context_entity_matches_module_check CHECK (
    context_entity_type IS NULL OR (
      (context_entity_type = 'exam'::text AND module = 'exams'::text)
      OR (context_entity_type = ANY (ARRAY['story'::text, 'story_chapter'::text]) AND module = 'stories'::text)
      OR (context_entity_type = ANY (ARRAY['ebook'::text, 'ebook_chapter'::text]) AND module = 'ebooks'::text)
      OR (context_entity_type = 'curated_deck'::text AND module = 'curated'::text)
    )
  ),
  ADD CONSTRAINT media_uploads_context_system_only_check CHECK (
    (owner_user_id IS NULL AND purpose IS NULL)
    OR (module IS NULL AND context_entity_type IS NULL AND context_entity_id IS NULL)
  );

ALTER TABLE public.media_assets
  ADD COLUMN IF NOT EXISTS module text,
  ADD COLUMN IF NOT EXISTS context_entity_type text,
  ADD COLUMN IF NOT EXISTS context_entity_id uuid;

ALTER TABLE public.media_assets
  DROP CONSTRAINT IF EXISTS media_assets_module_check,
  DROP CONSTRAINT IF EXISTS media_assets_context_entity_pair_check,
  DROP CONSTRAINT IF EXISTS media_assets_context_entity_matches_module_check,
  DROP CONSTRAINT IF EXISTS media_assets_context_system_only_check;

ALTER TABLE public.media_assets
  ADD CONSTRAINT media_assets_module_check CHECK (
    module IS NULL OR module = ANY (ARRAY['exams'::text, 'stories'::text, 'ebooks'::text, 'curated'::text, 'shared'::text])
  ),
  ADD CONSTRAINT media_assets_context_entity_pair_check CHECK (
    (context_entity_type IS NULL) = (context_entity_id IS NULL)
  ),
  ADD CONSTRAINT media_assets_context_entity_matches_module_check CHECK (
    context_entity_type IS NULL OR (
      (context_entity_type = 'exam'::text AND module = 'exams'::text)
      OR (context_entity_type = ANY (ARRAY['story'::text, 'story_chapter'::text]) AND module = 'stories'::text)
      OR (context_entity_type = ANY (ARRAY['ebook'::text, 'ebook_chapter'::text]) AND module = 'ebooks'::text)
      OR (context_entity_type = 'curated_deck'::text AND module = 'curated'::text)
    )
  ),
  ADD CONSTRAINT media_assets_context_system_only_check CHECK (
    (owner_user_id IS NULL AND owner_org_id IS NULL AND purpose IS NULL)
    OR (module IS NULL AND context_entity_type IS NULL AND context_entity_id IS NULL)
  );

CREATE INDEX IF NOT EXISTS idx_media_assets_system_module_entity
  ON public.media_assets (module, context_entity_type, context_entity_id, created_at DESC)
  WHERE owner_user_id IS NULL AND owner_org_id IS NULL AND purpose IS NULL;

CREATE TABLE IF NOT EXISTS public.media_asset_usages (
  id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE,
  module text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  revision_id uuid,
  role text NOT NULL,
  usage_state text NOT NULL,
  entity_label text DEFAULT ''::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT media_asset_usages_module_check CHECK (
    module = ANY (ARRAY['exams'::text, 'stories'::text, 'ebooks'::text, 'curated'::text, 'shared'::text])
  ),
  CONSTRAINT media_asset_usages_entity_type_check CHECK (
    entity_type = ANY (ARRAY['exam'::text, 'question_group'::text, 'story'::text, 'story_chapter'::text, 'ebook'::text, 'ebook_chapter'::text, 'curated_deck'::text])
  ),
  CONSTRAINT media_asset_usages_role_check CHECK (char_length(btrim(role)) BETWEEN 1 AND 60),
  CONSTRAINT media_asset_usages_state_check CHECK (
    usage_state = ANY (ARRAY['draft'::text, 'published'::text, 'historical'::text])
  ),
  CONSTRAINT media_asset_usages_unique UNIQUE (media_asset_id, module, entity_type, entity_id, role)
);

CREATE INDEX IF NOT EXISTS idx_media_asset_usages_entity
  ON public.media_asset_usages (module, entity_type, entity_id);

ALTER TABLE public.media_asset_usages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.media_asset_usages FROM PUBLIC, anon, authenticated;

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
purpose: Derive live N:N references of system media assets across exams, stories and explicit usage rows
reads: media_assets, exams, exam_versions, exam_attempts, exam_items, question_groups, questions, question_options, stories, story_chapters, story_paragraphs, media_asset_usages
writes: none
access: internal
sync_impact: none
';

-- Safe, idempotent backfill of module/context for existing system assets only.
-- Never touches personal, org or avatar assets; never deletes any asset; leaves unreferenced assets NULL (unclassified).
WITH derived AS (
  SELECT
    u.media_asset_id,
    count(DISTINCT u.module) AS module_count,
    min(u.module) AS single_module,
    count(DISTINCT (u.entity_type || ':' || u.entity_id::text)) FILTER (
      WHERE u.entity_type = ANY (ARRAY['exam'::text, 'story'::text, 'story_chapter'::text, 'ebook'::text, 'ebook_chapter'::text, 'curated_deck'::text])
    ) AS entity_count,
    min(u.entity_type) FILTER (
      WHERE u.entity_type = ANY (ARRAY['exam'::text, 'story'::text, 'story_chapter'::text, 'ebook'::text, 'ebook_chapter'::text, 'curated_deck'::text])
    ) AS single_entity_type,
    (min(u.entity_id::text) FILTER (
      WHERE u.entity_type = ANY (ARRAY['exam'::text, 'story'::text, 'story_chapter'::text, 'ebook'::text, 'ebook_chapter'::text, 'curated_deck'::text])
    ))::uuid AS single_entity_id
  FROM private.fc_media_list_asset_usages_internal(NULL) u
  GROUP BY u.media_asset_id
)
UPDATE public.media_assets a
SET
  module = CASE
    WHEN d.module_count > 1 THEN 'shared'::text
    ELSE d.single_module
  END,
  context_entity_type = CASE
    WHEN d.module_count = 1 AND d.entity_count = 1 THEN d.single_entity_type
    ELSE NULL
  END,
  context_entity_id = CASE
    WHEN d.module_count = 1 AND d.entity_count = 1 THEN d.single_entity_id
    ELSE NULL
  END
FROM derived d
WHERE a.id = d.media_asset_id
  AND a.owner_user_id IS NULL
  AND a.owner_org_id IS NULL
  AND a.purpose IS NULL
  AND a.module IS NULL;

-- Replace fc_media_begin_upload with optional module/entity context parameters (preserving 5/6/7-arg callers).
DROP FUNCTION IF EXISTS public.fc_media_begin_upload(uuid, uuid, text, bigint, text, integer, text);

CREATE OR REPLACE FUNCTION public.fc_media_begin_upload(
  p_actor uuid,
  p_id uuid,
  p_mime text,
  p_size bigint,
  p_name text,
  p_ttl_seconds integer DEFAULT 300,
  p_space text DEFAULT 'system'::text,
  p_module text DEFAULT NULL::text,
  p_entity_type text DEFAULT NULL::text,
  p_entity_id uuid DEFAULT NULL::uuid
) RETURNS TABLE(upload_key text, final_key text, expires_at timestamp with time zone, kind text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_rule public.media_type_rules;
  v_expires timestamptz;
  v_owner uuid;
  v_limit bigint;
  v_purpose text;
begin
  if p_space is null or p_space not in ('system', 'personal', 'avatar') then
    raise exception 'unknown space %', p_space using errcode = '22023';
  end if;
  if p_space = 'system' then
    perform public.fc_media_assert_media_actor(p_actor);
  elsif p_space = 'avatar' then
    if p_actor is null or not exists (select 1 from auth.users where id = p_actor) then
      raise exception 'sign in first' using errcode = '42501';
    end if;
    v_owner := p_actor;
    v_purpose := 'avatar';
  elsif not public.fc_media_check_actor_upload_personal(p_actor) then
    raise exception 'teacher role required' using errcode = '42501';
  else
    v_owner := p_actor;
  end if;

  if p_space <> 'system' and (p_module is not null or p_entity_type is not null or p_entity_id is not null) then
    raise exception 'only system media may carry a module context' using errcode = '23514';
  end if;
  if p_module is not null and p_module not in ('exams', 'stories', 'ebooks', 'curated', 'shared') then
    raise exception 'unknown module %', p_module using errcode = '22023';
  end if;
  if (p_entity_type is null) <> (p_entity_id is null) then
    raise exception 'entity type and entity id must be set together' using errcode = '22023';
  end if;
  if p_entity_type is not null and not (
    (p_entity_type = 'exam' and p_module = 'exams')
    or (p_entity_type in ('story', 'story_chapter') and p_module = 'stories')
    or (p_entity_type in ('ebook', 'ebook_chapter') and p_module = 'ebooks')
    or (p_entity_type = 'curated_deck' and p_module = 'curated')
  ) then
    raise exception 'entity type % does not match module %', p_entity_type, coalesce(p_module, 'null') using errcode = '23514';
  end if;

  select * into v_rule from public.media_type_rules r where r.mime_type = p_mime;
  if not found then
    raise exception 'file type % is not allowed', p_mime using errcode = '23514';
  end if;
  if v_purpose = 'avatar' and v_rule.kind <> 'image' then
    raise exception 'a profile picture must be an image' using errcode = '23514';
  end if;
  if p_size is null or p_size <= 0 or p_size > v_rule.max_bytes or (v_purpose = 'avatar' and p_size > 1048576) then
    raise exception 'a % may be at most % bytes', case when v_purpose = 'avatar' then 'profile picture' else v_rule.kind end, case when v_purpose = 'avatar' then 1048576 else v_rule.max_bytes end using errcode = '23514';
  end if;
  if p_ttl_seconds is null or p_ttl_seconds not between 30 and 900 then
    raise exception 'the upload window must be 30 to 900 seconds' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 200 then
    raise exception 'the name must be 1 to 200 characters' using errcode = '22023';
  end if;
  if (select count(*) from public.media_uploads u where u.created_by = p_actor and u.status = 'pending' and u.expires_at > now()) >= 20 then
    raise exception 'too many uploads in progress' using errcode = '53400';
  end if;
  if v_owner is not null and v_purpose is null then
    v_limit := public.fc_media_get_personal_media_limit_bytes();
    insert into public.media_quota_usage (owner_user_id) values (v_owner) on conflict (owner_user_id) do nothing;
    update public.media_quota_usage q set used_bytes = q.used_bytes + p_size, updated_at = now()
    where q.owner_user_id = v_owner and q.used_bytes + p_size <= v_limit;
    if not found then
      raise exception 'media storage quota exceeded (limit % bytes)', v_limit using errcode = '53100';
    end if;
  end if;
  v_expires := now() + make_interval(secs => p_ttl_seconds);
  insert into public.media_uploads (
    id, upload_key, final_key, mime_type, declared_size, original_name, created_by, expires_at,
    owner_user_id, reserved_bytes, purpose, module, context_entity_type, context_entity_id
  )
  values (
    p_id, 'uploads/' || p_id::text, p_id::text || '.' || v_rule.extension, p_mime, p_size, btrim(p_name), p_actor, v_expires,
    v_owner, case when v_owner is null or v_purpose is not null then 0 else p_size end, v_purpose,
    p_module, p_entity_type, p_entity_id
  );
  return query select 'uploads/' || p_id::text, p_id::text || '.' || v_rule.extension, v_expires, v_rule.kind;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_begin_upload(p_actor uuid, p_id uuid, p_mime text, p_size bigint, p_name text, p_ttl_seconds integer, p_space text, p_module text, p_entity_type text, p_entity_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_begin_upload(p_actor uuid, p_id uuid, p_mime text, p_size bigint, p_name text, p_ttl_seconds integer, p_space text, p_module text, p_entity_type text, p_entity_id uuid) TO service_role;

comment on function public.fc_media_begin_upload(p_actor uuid, p_id uuid, p_mime text, p_size bigint, p_name text, p_ttl_seconds integer, p_space text, p_module text, p_entity_type text, p_entity_id uuid) is '
domain: media
primary_entity: upload
purpose: Begin upload (with optional module and entity context for system library uploads)
reads: auth.users, media_type_rules, media_uploads
writes: media_uploads, media_quota_usage
access: service_role
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_complete_upload(p_actor uuid, p_id uuid, p_stored_mime text, p_stored_size bigint, p_sniffed_format text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_ticket public.media_uploads;
  v_rule public.media_type_rules;
  v_reason text;
begin
  perform public.fc_media_assert_media_ticket(p_actor, p_id);
  select * into v_ticket from public.media_uploads u where u.id = p_id for update;
  if v_ticket.status = 'completed' then
    return 'already_registered';
  end if;
  if v_ticket.status = 'failed' then
    return 'rejected:' || coalesce(v_ticket.failure, 'failed');
  end if;
  if now() > v_ticket.expires_at + interval '10 minutes' then
    update public.media_uploads set status = 'failed', failure = 'expired' where id = p_id;
    perform public.fc_media_release_media_reservation(p_id);
    return 'rejected:expired';
  end if;
  select * into v_rule from public.media_type_rules r where r.mime_type = v_ticket.mime_type;
  v_reason := case
    when p_stored_size is null or p_stored_size <= 0 then 'empty'
    when p_stored_size > v_rule.max_bytes or (v_ticket.purpose = 'avatar' and p_stored_size > 1048576) then 'too_large'
    when p_stored_size <> v_ticket.declared_size then 'size_mismatch'
    when p_stored_mime is distinct from v_ticket.mime_type then 'type_mismatch'
    when p_sniffed_format is distinct from v_rule.sniff_format then 'content_mismatch'
  end;
  if v_reason is not null then
    update public.media_uploads set status = 'failed', failure = v_reason where id = p_id;
    perform public.fc_media_release_media_reservation(p_id);
    return 'rejected:' || v_reason;
  end if;
  insert into public.media_assets (
    id, object_path, kind, mime_type, size_bytes, original_name, created_by, owner_user_id, purpose,
    module, context_entity_type, context_entity_id
  )
  values (
    v_ticket.id, v_ticket.final_key, v_rule.kind, v_ticket.mime_type, p_stored_size, v_ticket.original_name, p_actor, v_ticket.owner_user_id, v_ticket.purpose,
    v_ticket.module, v_ticket.context_entity_type, v_ticket.context_entity_id
  );
  if v_ticket.owner_user_id is not null and v_ticket.purpose is null then
    update public.media_quota_usage q set used_bytes = greatest(q.used_bytes + p_stored_size - v_ticket.reserved_bytes, 0), updated_at = now()
    where q.owner_user_id = v_ticket.owner_user_id;
  end if;
  update public.media_uploads set status = 'completed', reserved_bytes = 0 where id = p_id;
  if v_ticket.owner_user_id is null then
    perform public.fc_admin_write_audit_as(p_actor, 'content.media_added', 'media_asset', p_id::text, null,
      jsonb_build_object(
        'kind', v_rule.kind,
        'name', v_ticket.original_name,
        'module', v_ticket.module,
        'entity_type', v_ticket.context_entity_type,
        'entity_id', v_ticket.context_entity_id
      ));
  end if;
  return 'registered';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_complete_upload(p_actor uuid, p_id uuid, p_stored_mime text, p_stored_size bigint, p_sniffed_format text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_complete_upload(p_actor uuid, p_id uuid, p_stored_mime text, p_stored_size bigint, p_sniffed_format text) TO service_role;

comment on function public.fc_media_complete_upload(p_actor uuid, p_id uuid, p_stored_mime text, p_stored_size bigint, p_sniffed_format text) is '
domain: media
primary_entity: upload
purpose: Complete upload and persist module/entity context for system assets
reads: media_uploads, media_type_rules
writes: media_assets, media_uploads, media_quota_usage
access: service_role
sync_impact: none
';

-- Replace fc_media_list_media_page with SQL-level module, entity and usage filters before LIMIT.
DROP FUNCTION IF EXISTS public.fc_media_list_media_page(text, text, text, text, integer, integer);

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
reads: media_assets, exams, stories, story_chapters, curated_decks, exam_versions, exam_attempts, exam_items, question_groups, questions, question_options, story_paragraphs, media_asset_usages
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_get_asset_usages(p_id uuid)
RETURNS TABLE(
  module text,
  entity_type text,
  entity_id uuid,
  entity_label text,
  role text,
  usage_state text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
declare
  v_asset public.media_assets;
begin
  perform public.fc_accounts_assert_permission('media.manage');
  select * into v_asset from public.media_assets a where a.id = p_id;
  if not found then
    raise exception 'unknown media' using errcode = '22023';
  end if;
  if v_asset.owner_user_id is not null or v_asset.owner_org_id is not null or v_asset.purpose is not null then
    raise exception 'only system media usages can be inspected' using errcode = '42501';
  end if;
  return query
  select u.module, u.entity_type, u.entity_id, u.entity_label, u.role, u.usage_state
  from private.fc_media_list_asset_usages_internal(p_id) u
  order by u.module, u.entity_type, u.entity_label, u.role;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_get_asset_usages(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_get_asset_usages(p_id uuid) TO authenticated;

comment on function public.fc_media_get_asset_usages(p_id uuid) is '
domain: media
primary_entity: media_asset_usages
purpose: List every live reference of a system media asset across modules and entities
reads: media_assets, exams, exam_versions, exam_attempts, exam_items, question_groups, questions, question_options, stories, story_chapters, story_paragraphs, media_asset_usages
writes: none
access: authenticated
sync_impact: none
';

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
purpose: List selectable module entities (exams, stories, chapters, curated decks) with media counts for Admin media filtering and upload context
reads: exams, stories, story_chapters, curated_decks, media_assets, media_asset_usages
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_update_asset_context(
  p_id uuid,
  p_module text DEFAULT NULL::text,
  p_entity_type text DEFAULT NULL::text,
  p_entity_id uuid DEFAULT NULL::uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
declare
  v_asset public.media_assets;
  v_actor uuid := (select auth.uid());
begin
  perform public.fc_accounts_assert_permission('media.manage');
  select * into v_asset from public.media_assets a where a.id = p_id for update;
  if not found then
    raise exception 'unknown media' using errcode = '22023';
  end if;
  if v_asset.owner_user_id is not null or v_asset.owner_org_id is not null or v_asset.purpose is not null then
    raise exception 'only system media can be classified by module' using errcode = '42501';
  end if;
  if p_module is not null and p_module not in ('exams', 'stories', 'ebooks', 'curated', 'shared') then
    raise exception 'unknown module %', p_module using errcode = '22023';
  end if;
  if (p_entity_type is null) <> (p_entity_id is null) then
    raise exception 'entity type and entity id must be set together' using errcode = '22023';
  end if;
  if p_entity_type is not null and not (
    (p_entity_type = 'exam' and p_module = 'exams')
    or (p_entity_type in ('story', 'story_chapter') and p_module = 'stories')
    or (p_entity_type in ('ebook', 'ebook_chapter') and p_module = 'ebooks')
    or (p_entity_type = 'curated_deck' and p_module = 'curated')
  ) then
    raise exception 'entity type % does not match module %', p_entity_type, coalesce(p_module, 'null') using errcode = '23514';
  end if;

  update public.media_assets
  set module = p_module,
      context_entity_type = p_entity_type,
      context_entity_id = p_entity_id
  where id = p_id;

  perform public.fc_admin_write_audit_as(
    v_actor,
    'content.media_context_updated',
    'media_asset',
    p_id::text,
    jsonb_build_object('module', v_asset.module, 'entity_type', v_asset.context_entity_type, 'entity_id', v_asset.context_entity_id),
    jsonb_build_object('module', p_module, 'entity_type', p_entity_type, 'entity_id', p_entity_id)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_update_asset_context(p_id uuid, p_module text, p_entity_type text, p_entity_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_update_asset_context(p_id uuid, p_module text, p_entity_type text, p_entity_id uuid) TO authenticated;

comment on function public.fc_media_update_asset_context(p_id uuid, p_module text, p_entity_type text, p_entity_id uuid) is '
domain: media
primary_entity: media_asset
purpose: Reclassify a system media asset into a module and optional entity context with audit trail
reads: media_assets
writes: media_assets
access: authenticated
sync_impact: none
';
