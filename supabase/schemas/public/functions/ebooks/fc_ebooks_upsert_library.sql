CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_library(
  p_ebook_id uuid,
  p_added_at timestamp with time zone,
  p_deleted_at timestamp with time zone
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user_id uuid := (select auth.uid());
  v_added_at timestamptz := least(coalesce(p_added_at, now()), now());
  v_deleted_at timestamptz := case when p_deleted_at is not null then least(p_deleted_at, now()) else null end;
  v_book public.ebooks;
  v_id text;
begin
  if v_user_id is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if p_ebook_id is null then
    raise exception 'ebook_id is required' using errcode = '22023';
  end if;
  select * into v_book from public.ebooks b where b.id = p_ebook_id;
  if not found then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if not public.fc_accounts_check_permission('stories.edit') then
    if v_book.access_mode <> 'public_authenticated' or v_book.published_at is null then
      raise exception 'ebook is not accessible' using errcode = '42501';
    end if;
    if p_deleted_at is null and not v_book.is_visible then
      raise exception 'ebook is not currently visible' using errcode = '42501';
    end if;
  end if;

  v_id := v_user_id::text || ':' || p_ebook_id::text;

  insert into public.user_ebook_library (id, user_id, ebook_id, added_at, deleted_at)
  values (v_id, v_user_id, p_ebook_id, v_added_at, v_deleted_at)
  on conflict (user_id, ebook_id) do update
    set added_at = excluded.added_at,
        deleted_at = excluded.deleted_at
    where greatest(excluded.added_at, coalesce(excluded.deleted_at, excluded.added_at))
       >= greatest(public.user_ebook_library.added_at, coalesce(public.user_ebook_library.deleted_at, public.user_ebook_library.added_at));

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_library(p_ebook_id uuid, p_added_at timestamp with time zone, p_deleted_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_library(p_ebook_id uuid, p_added_at timestamp with time zone, p_deleted_at timestamp with time zone) TO authenticated;

comment on function public.fc_ebooks_upsert_library(p_ebook_id uuid, p_added_at timestamp with time zone, p_deleted_at timestamp with time zone) is '
domain: ebooks
primary_entity: user_ebook_library
purpose: Add or soft-remove an accessible ebook in the signed-in learner library with deterministic row id and out-of-order LWW guard
reads: ebooks
writes: user_ebook_library
access: authenticated (own row)
sync_impact: user_ebooks
';
