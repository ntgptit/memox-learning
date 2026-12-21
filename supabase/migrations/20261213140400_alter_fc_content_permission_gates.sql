-- P5 5a-2: the gates of the content routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_content_archive_content_source, fc_content_archive_content_tag, fc_content_assert_curated_author, fc_content_delete_curated_deck, fc_content_list_content_sources, fc_content_list_content_sources_page, fc_content_list_content_tags, fc_content_list_content_tags_page, fc_content_save_content_source, fc_content_save_content_tag.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
CREATE OR REPLACE FUNCTION public.fc_content_archive_content_source(p_id uuid, p_archived boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  update public.content_sources set archived_at = case when p_archived then coalesce(archived_at, now()) else null end, updated_at = now() where id = p_id;
  if not found then
    raise exception 'unknown source' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit(case when p_archived then 'content.source_archived' else 'content.source_restored' end, 'content_source', p_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_archive_content_source(p_id uuid, p_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_archive_content_source(p_id uuid, p_archived boolean) TO authenticated;

comment on function public.fc_content_archive_content_source(p_id uuid, p_archived boolean) is '
domain: content
primary_entity: content_source
purpose: Archive content source
reads: none
writes: content_sources
access: authenticated
sync_impact: content_sources
';

CREATE OR REPLACE FUNCTION public.fc_content_archive_content_tag(p_id uuid, p_archived boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  update public.content_tags set archived_at = case when p_archived then coalesce(archived_at, now()) else null end where id = p_id;
  if not found then
    raise exception 'unknown tag' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit(case when p_archived then 'content.tag_archived' else 'content.tag_restored' end, 'content_tag', p_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_archive_content_tag(p_id uuid, p_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_archive_content_tag(p_id uuid, p_archived boolean) TO authenticated;

comment on function public.fc_content_archive_content_tag(p_id uuid, p_archived boolean) is '
domain: content
primary_entity: content_tag
purpose: Archive content tag
reads: none
writes: content_tags
access: authenticated
sync_impact: content_tags
';

CREATE OR REPLACE FUNCTION public.fc_content_assert_curated_author() RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('curated.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_assert_curated_author() FROM PUBLIC, anon, authenticated;

comment on function public.fc_content_assert_curated_author() is '
domain: content
primary_entity: curated_author
purpose: Assert curated author
reads: none
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_content_delete_curated_deck(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_deck public.curated_decks;
  v_decks integer;
begin
  if not (select public.fc_accounts_check_permission('curated.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select * into v_deck from public.curated_decks where id = p_id for update;
  if not found then
    raise exception 'unknown deck' using errcode = '22023';
  end if;
  perform public.fc_content_assert_curated_deck_draft(p_id);
  select count(*) into v_decks from public.fc_content_get_curated_deck_tree(p_id);
  delete from public.curated_decks where id = p_id;
  perform public.fc_admin_write_audit('content.deck_deleted', 'curated_deck', p_id::text, jsonb_build_object('name', coalesce(nullif(v_deck.first_name, ''), v_deck.second_name)), jsonb_build_object('decks', v_decks));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_delete_curated_deck(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_delete_curated_deck(p_id uuid) TO authenticated;

comment on function public.fc_content_delete_curated_deck(p_id uuid) is '
domain: content
primary_entity: curated_deck
purpose: Delete curated deck
reads: curated_decks
writes: curated_decks
access: authenticated
sync_impact: curated_decks
';

CREATE OR REPLACE FUNCTION public.fc_content_list_content_sources(p_include_archived boolean DEFAULT false) RETURNS SETOF public.content_sources
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  return query
  select s.* from public.content_sources s
  where (p_include_archived or s.archived_at is null) and not s.is_self_default
  order by s.name;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_content_sources(p_include_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_content_sources(p_include_archived boolean) TO authenticated;

comment on function public.fc_content_list_content_sources(p_include_archived boolean) is '
domain: content
primary_entity: content_sources
purpose: List content sources
reads: content_sources
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_content_list_content_sources_page(p_search text DEFAULT NULL::text, p_license text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_sort text DEFAULT 'name_asc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, name text, author text, url text, license text, license_note text, archived boolean, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'name_asc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  if v_sort not in ('name_asc', 'name_desc', 'author_asc', 'author_desc', 'license_asc', 'license_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('active', 'archived') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  return query
  select s.id, s.name, s.author, s.url, s.license, s.license_note, s.archived_at is not null, count(*) over ()
  from public.content_sources s
  where not s.is_self_default
    and (coalesce(p_search, '') = '' or s.name ilike v_like or s.author ilike v_like)
    and (p_license is null or s.license = p_license)
    and (p_state is null or (p_state = 'archived') = (s.archived_at is not null))
  order by
    case when v_sort = 'name_asc' then lower(s.name) end asc,
    case when v_sort = 'name_desc' then lower(s.name) end desc,
    case when v_sort = 'author_asc' then lower(s.author) end asc nulls last,
    case when v_sort = 'author_desc' then lower(s.author) end desc nulls last,
    case when v_sort = 'license_asc' then s.license end asc,
    case when v_sort = 'license_desc' then s.license end desc,
    lower(s.name), s.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_content_sources_page(p_search text, p_license text, p_state text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_content_sources_page(p_search text, p_license text, p_state text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_content_list_content_sources_page(p_search text, p_license text, p_state text, p_sort text, p_limit integer, p_offset integer) is '
domain: content
primary_entity: content_sources
purpose: List content sources a page at a time (search by name or author, license and state filters, whitelisted sort), each row with the total of the filtered set
reads: content_sources
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_content_list_content_tags(p_kind text DEFAULT NULL::text, p_include_archived boolean DEFAULT false) RETURNS SETOF public.content_tags
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  return query
  select t.* from public.content_tags t
  where (p_kind is null or t.kind = p_kind) and (p_include_archived or t.archived_at is null)
  order by t.kind, t.sort_order, t.name;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_content_tags(p_kind text, p_include_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_content_tags(p_kind text, p_include_archived boolean) TO authenticated;

comment on function public.fc_content_list_content_tags(p_kind text, p_include_archived boolean) is '
domain: content
primary_entity: content_tags
purpose: List content tags
reads: content_tags
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_content_list_content_tags_page(p_search text DEFAULT NULL::text, p_kind text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_sort text DEFAULT 'kind_asc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, kind text, slug text, name text, sort_order integer, archived boolean, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'kind_asc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  if v_sort not in ('kind_asc', 'kind_desc', 'name_asc', 'name_desc', 'slug_asc', 'slug_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('active', 'archived') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  return query
  select t.id, t.kind, t.slug, t.name, t.sort_order, t.archived_at is not null, count(*) over ()
  from public.content_tags t
  where (coalesce(p_search, '') = '' or t.name ilike v_like or t.slug ilike v_like)
    and (p_kind is null or t.kind = p_kind)
    and (p_state is null or (p_state = 'archived') = (t.archived_at is not null))
  order by
    case when v_sort = 'kind_asc' then t.kind end asc,
    case when v_sort = 'kind_desc' then t.kind end desc,
    case when v_sort = 'name_asc' then lower(t.name) end asc,
    case when v_sort = 'name_desc' then lower(t.name) end desc,
    case when v_sort = 'slug_asc' then t.slug end asc,
    case when v_sort = 'slug_desc' then t.slug end desc,
    t.kind, t.sort_order, t.name, t.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_content_tags_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_content_tags_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_content_list_content_tags_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) is '
domain: content
primary_entity: content_tags
purpose: List content tags a page at a time (search by name or slug, kind and state filters, whitelisted sort), each row with the total of the filtered set
reads: content_tags
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_content_save_content_source(p_id uuid, p_name text, p_author text, p_url text, p_license text, p_license_note text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_before public.content_sources;
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  if p_id is null then
    insert into public.content_sources (name, author, url, license, license_note)
    values (btrim(p_name), nullif(btrim(p_author), ''), nullif(btrim(p_url), ''), p_license, nullif(btrim(p_license_note), ''))
    returning id into v_id;
    perform public.fc_admin_write_audit('content.source_created', 'content_source', v_id::text, null, jsonb_build_object('name', btrim(p_name), 'license', p_license));
    return v_id;
  end if;
  select * into v_before from public.content_sources where id = p_id for update;
  if not found then
    raise exception 'unknown source' using errcode = '22023';
  end if;
  update public.content_sources
  set name = btrim(p_name), author = nullif(btrim(p_author), ''), url = nullif(btrim(p_url), ''), license = p_license,
      license_note = nullif(btrim(p_license_note), ''), updated_at = now()
  where id = p_id;
  perform public.fc_admin_write_audit(
    'content.source_updated', 'content_source', p_id::text,
    jsonb_build_object('name', v_before.name, 'license', v_before.license),
    jsonb_build_object('name', btrim(p_name), 'license', p_license)
  );
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_save_content_source(p_id uuid, p_name text, p_author text, p_url text, p_license text, p_license_note text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_save_content_source(p_id uuid, p_name text, p_author text, p_url text, p_license text, p_license_note text) TO authenticated;

comment on function public.fc_content_save_content_source(p_id uuid, p_name text, p_author text, p_url text, p_license text, p_license_note text) is '
domain: content
primary_entity: content_source
purpose: Save content source
reads: content_sources
writes: content_sources
access: authenticated
sync_impact: content_sources
';

CREATE OR REPLACE FUNCTION public.fc_content_save_content_tag(p_id uuid, p_kind text, p_slug text, p_name text, p_sort_order integer DEFAULT 0) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_before public.content_tags;
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  if p_id is null then
    insert into public.content_tags (kind, slug, name, sort_order) values (p_kind, p_slug, btrim(p_name), coalesce(p_sort_order, 0))
    returning id into v_id;
    perform public.fc_admin_write_audit('content.tag_created', 'content_tag', v_id::text, null, jsonb_build_object('kind', p_kind, 'slug', p_slug, 'name', btrim(p_name)));
    return v_id;
  end if;
  select * into v_before from public.content_tags where id = p_id for update;
  if not found then
    raise exception 'unknown tag' using errcode = '22023';
  end if;
  update public.content_tags set kind = p_kind, slug = p_slug, name = btrim(p_name), sort_order = coalesce(p_sort_order, 0) where id = p_id;
  perform public.fc_admin_write_audit(
    'content.tag_updated', 'content_tag', p_id::text,
    jsonb_build_object('kind', v_before.kind, 'slug', v_before.slug, 'name', v_before.name),
    jsonb_build_object('kind', p_kind, 'slug', p_slug, 'name', btrim(p_name))
  );
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_save_content_tag(p_id uuid, p_kind text, p_slug text, p_name text, p_sort_order integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_save_content_tag(p_id uuid, p_kind text, p_slug text, p_name text, p_sort_order integer) TO authenticated;

comment on function public.fc_content_save_content_tag(p_id uuid, p_kind text, p_slug text, p_name text, p_sort_order integer) is '
domain: content
primary_entity: content_tag
purpose: Save content tag
reads: content_tags
writes: content_tags
access: authenticated
sync_impact: content_tags
';
