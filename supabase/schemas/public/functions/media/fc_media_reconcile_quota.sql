CREATE OR REPLACE FUNCTION public.fc_media_reconcile_quota() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_count integer;
begin
  with truth as (
    select o.owner_user_id, coalesce(sum(parts.bytes), 0)::bigint as bytes
    from (
      select owner_user_id from public.media_quota_usage
      union select owner_user_id from public.media_assets where owner_user_id is not null and purpose is null
      union select owner_user_id from public.media_uploads where owner_user_id is not null and reserved_bytes > 0
    ) o
    left join (
      select a.owner_user_id, a.size_bytes as bytes from public.media_assets a where a.owner_user_id is not null and a.purpose is null
      union all
      select u.owner_user_id, u.reserved_bytes from public.media_uploads u where u.owner_user_id is not null and u.reserved_bytes > 0
    ) parts on parts.owner_user_id = o.owner_user_id
    group by o.owner_user_id
  )
  insert into public.media_quota_usage as q (owner_user_id, used_bytes)
  select t.owner_user_id, t.bytes from truth t
  on conflict (owner_user_id) do update set used_bytes = excluded.used_bytes, updated_at = now()
  where q.used_bytes <> excluded.used_bytes;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_reconcile_quota() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_reconcile_quota() TO service_role;

comment on function public.fc_media_reconcile_quota() is '
domain: media
primary_entity: quota
purpose: Reconcile quota
reads: media_quota_usage, media_assets, media_uploads
writes: media_quota_usage
access: service_role
sync_impact: none
';
