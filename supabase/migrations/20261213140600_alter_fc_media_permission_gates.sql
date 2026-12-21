-- P5 5a-2: the gates of the media routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_media_check_actor_editor, fc_media_check_actor_upload_personal, fc_media_get_media_rules, fc_media_list_media, fc_media_list_media_page, fc_media_resolve_asset.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
CREATE OR REPLACE FUNCTION public.fc_media_check_actor_editor(p_actor uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.fc_accounts_check_actor_permission(p_actor, 'media.manage')
$$;

REVOKE ALL ON FUNCTION public.fc_media_check_actor_editor(p_actor uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_check_actor_editor(p_actor uuid) TO service_role;

comment on function public.fc_media_check_actor_editor(p_actor uuid) is '
domain: media
primary_entity: actor_editor
purpose: Check actor editor
reads: user_roles
writes: none
access: service_role
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_check_actor_upload_personal(p_actor uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select p_actor is not null and (
    public.fc_accounts_check_actor_permission(p_actor, 'teach.personal')
    or exists (select 1 from public.exams where owner_user_id = p_actor)
    or exists (select 1 from public.question_groups where owner_user_id = p_actor)
  )
$$;

REVOKE ALL ON FUNCTION public.fc_media_check_actor_upload_personal(p_actor uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_media_check_actor_upload_personal(p_actor uuid) is '
domain: media
primary_entity: actor_upload_personal
purpose: Check actor upload personal
reads: user_roles, exams, question_groups
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_get_media_rules() RETURNS SETOF public.media_type_rules
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('media.manage');
  return query select r.* from public.media_type_rules r order by r.kind, r.mime_type;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_get_media_rules() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_get_media_rules() TO authenticated;

comment on function public.fc_media_get_media_rules() is '
domain: media
primary_entity: media_rules
purpose: Get media rules
reads: media_type_rules
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_list_media() RETURNS SETOF public.media_assets
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('media.manage');
  return query select a.* from public.media_assets a where a.owner_user_id is null and a.owner_org_id is null order by a.created_at desc, a.id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_list_media() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_list_media() TO authenticated;

comment on function public.fc_media_list_media() is '
domain: media
primary_entity: media
purpose: List media
reads: media_assets
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_list_media_page(p_search text DEFAULT NULL::text, p_kind text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_sort text DEFAULT 'created_desc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, object_path text, kind text, mime_type text, size_bytes bigint, original_name text, status text, created_at timestamp with time zone, total bigint)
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
  return query
  select a.id, a.object_path, a.kind::text, a.mime_type, a.size_bytes::bigint, a.original_name, a.status::text, a.created_at, count(*) over ()
  from public.media_assets a
  where a.owner_user_id is null and a.owner_org_id is null
    and (coalesce(p_search, '') = '' or a.original_name ilike v_like)
    and (p_kind is null or a.kind::text = p_kind)
    and (p_state is null or a.status::text = p_state)
  order by
    case when v_sort = 'created_asc' then a.created_at end asc,
    case when v_sort = 'name_asc' then lower(a.original_name) end asc,
    case when v_sort = 'name_desc' then lower(a.original_name) end desc,
    case when v_sort = 'size_asc' then a.size_bytes end asc,
    case when v_sort = 'size_desc' then a.size_bytes end desc,
    a.created_at desc, a.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) is '
domain: media
primary_entity: media
purpose: List the library files a page at a time (search by file name, kind and state filters, whitelisted sort), each row with the total of the filtered set
reads: media_assets
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_resolve_asset(p_actor uuid, p_id uuid) RETURNS TABLE(object_path text, mime_type text, status text, is_editor boolean)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_editor boolean := public.fc_media_check_actor_editor(p_actor);
  v_admin boolean;
begin
  if p_actor is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  v_admin := public.fc_accounts_check_actor_permission(p_actor, 'media.view_personal');
  return query
  select a.object_path, a.mime_type, a.status, v_editor
  from public.media_assets a
  where a.id = p_id
    and (
      (a.owner_user_id is null and a.owner_org_id is null and (v_editor or a.status = 'published'))
      or a.owner_user_id = p_actor
      or (a.purpose = 'avatar' and v_admin)
    );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_resolve_asset(p_actor uuid, p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_resolve_asset(p_actor uuid, p_id uuid) TO service_role;

comment on function public.fc_media_resolve_asset(p_actor uuid, p_id uuid) is '
domain: media
primary_entity: asset
purpose: Resolve asset
reads: user_roles, media_assets
writes: none
access: service_role
sync_impact: none
';
