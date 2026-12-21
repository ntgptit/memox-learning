-- Create fc_support_block_user (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/support/fc_support_block_user.sql.
CREATE OR REPLACE FUNCTION public.fc_support_block_user(p_user_id uuid, p_until timestamp with time zone, p_reason text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, ''), E' \t\r\n'), '');
  v_conv public.support_conversations;
begin
  if not (select public.fc_support_check_agent()) then
    raise exception 'support role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'a user is required' using errcode = '22023';
  end if;
  if p_until is not null and (v_reason is null or char_length(v_reason) > 500) then
    raise exception 'a reason of 1 to 500 characters is required to block' using errcode = '22023';
  end if;
  -- "infinity" blocks for good; any other time must still be ahead.
  if p_until is not null and p_until <> 'infinity'::timestamptz and p_until <= now() then
    raise exception 'the end of a block must be in the future' using errcode = '22023';
  end if;
  if v_reason is not null and char_length(v_reason) > 500 then
    raise exception 'a reason has at most 500 characters' using errcode = '22023';
  end if;

  select * into v_conv from public.support_conversations where user_id = p_user_id for update;
  if not found then
    raise exception 'this user has no support conversation' using errcode = 'P0002';
  end if;
  if v_conv.blocked_until is not distinct from p_until then
    return;
  end if;

  update public.support_conversations set blocked_until = p_until where id = v_conv.id;
  perform public.fc_admin_write_audit(
    case when p_until is null then 'support.user_unblocked' else 'support.user_blocked' end,
    'support_conversation', v_conv.id::text,
    jsonb_build_object('blocked_until', v_conv.blocked_until), jsonb_build_object('blocked_until', p_until, 'user_id', p_user_id), v_reason);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_support_block_user(p_user_id uuid, p_until timestamp with time zone, p_reason text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_block_user(p_user_id uuid, p_until timestamp with time zone, p_reason text) TO authenticated;

comment on function public.fc_support_block_user(p_user_id uuid, p_until timestamp with time zone, p_reason text) is '
domain: support
primary_entity: conversation
purpose: A support agent blocks a user from sending until a time (infinity = for good; a reason is required) or lifts the block (null); audited
reads: support_conversations
writes: support_conversations, admin_audit_logs
access: authenticated
sync_impact: user_support
';
