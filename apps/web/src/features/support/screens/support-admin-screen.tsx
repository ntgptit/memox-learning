import { useCallback, useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { blockUser, hideMessage, listConversations, setConversationStatus } from '../data/support-admin-rpc'
import { blockUntil, personName, type BlockPeriod, type InboxFilter, type InboxRow } from '../domain/support-admin'
import { useSupportConversation } from '../hooks/use-support-conversation'
import { INBOX_PAGE, useSupportInbox } from '../hooks/use-support-inbox'
import { useSupportLive } from '../hooks/use-support-live'
import { useSupportUserContext } from '../hooks/use-support-user-context'
import { BlockUserDialog, HideMessageDialog, UnblockUserDialog } from '../ui/support-admin-dialogs'
import { SupportAdminView } from '../ui/support-admin-view'

const log = createLogger('support-admin')

type Asking = { kind: 'none' } | { kind: 'hide'; messageId: string } | { kind: 'block' } | { kind: 'unblock' }

export function SupportAdminScreen({ conversationId, newUserId }: { conversationId: string | null; newUserId: string | null }) {
  const t = useT()
  const toast = useToast()
  const online = useOnlineStatus()
  const { live, signal } = useSupportLive(online)
  const [filter, setFilter] = useState<InboxFilter>('open')
  const [query, setQuery] = useState('')
  const inbox = useSupportInbox({ filter, query, online, live, signal })
  const inboxRow = inbox.rows.find((candidate) => candidate.id === conversationId) ?? null
  const [cachedRow, setCachedRow] = useState<InboxRow | null>(null)
  const [asking, setAsking] = useState<Asking>({ kind: 'none' })
  const [reason, setReason] = useState('')
  const [period, setPeriod] = useState<BlockPeriod>('day')
  const [pending, setPending] = useState(false)

  const targetKey = `${conversationId ?? ''}:${newUserId ?? ''}`
  const [prevTarget, setPrevTarget] = useState(targetKey)
  if (prevTarget !== targetKey) {
    setPrevTarget(targetKey)
    setAsking({ kind: 'none' })
    setReason('')
    setPeriod('day')
    if (conversationId === null) setCachedRow(null)
  }

  if (inboxRow !== null && cachedRow !== inboxRow) {
    setCachedRow(inboxRow)
  }

  const row = inboxRow ?? (cachedRow?.id === conversationId ? cachedRow : null)
  const needsFallback = conversationId !== null && row === null && online

  useEffect(() => {
    const client = getSupabaseClient()
    if (!needsFallback || client === null) return
    let active = true
    listConversations(client, { status: null, query: '', before: null, limit: INBOX_PAGE }).then(
      (page) => {
        if (!active) return
        const found = page.find((candidate) => candidate.id === conversationId) ?? null
        if (found !== null) setCachedRow(found)
      },
      (error: unknown) => log.warn('resolving open support conversation failed', error),
    )
    return () => {
      active = false
    }
  }, [conversationId, needsFallback])

  const userId = row?.userId ?? newUserId
  const reloadInbox = inbox.reload
  const conversation = useSupportConversation({ conversationId, userId, online, signal, onRead: reloadInbox })
  const userContext = useSupportUserContext(userId)

  const act = useCallback(
    (action: () => Promise<void>, failed: string, patch?: (current: InboxRow) => InboxRow) => {
      setPending(true)
      action()
        .then(() => {
          setAsking({ kind: 'none' })
          if (patch !== undefined) setCachedRow((current) => (current === null ? null : patch(current)))
          conversation.reload()
          reloadInbox()
        })
        .catch((error: unknown) => {
          log.warn('a support action failed', error)
          toast.add({ title: failed, type: 'error', priority: 'high' })
        })
        .finally(() => setPending(false))
    },
    [conversation, reloadInbox, toast],
  )
  const ask = (next: Asking) => {
    setReason('')
    setPeriod('day')
    setAsking(next)
  }
  const close = (open: boolean) => !open && !pending && setAsking({ kind: 'none' })
  const client = getSupabaseClient()
  const failed = t('admin.users.failed')

  const handleReply = useCallback(
    async (body: string) => {
      const sent = await conversation.reply(body)
      if (sent) {
        setCachedRow((current) => (current === null ? null : { ...current, status: current.status === 'open' ? 'waiting_user' : current.status }))
        reloadInbox()
      }
      return sent
    },
    [conversation, reloadInbox],
  )

  const person = row === null ? null : { name: personName(row), email: row.emailMasked, userId: row.userId }
  const paneStatus = conversationId === null ? 'new' : conversation.status

  return (
    <SupportAdminView
      inbox={{
        status: inbox.status,
        rows: inbox.rows,
        filter,
        onFilterChange: setFilter,
        query,
        onQueryChange: setQuery,
        selectedId: conversationId,
        online,
        liveLost: live !== 'connected',
        hasMore: inbox.hasMore,
        onLoadMore: inbox.loadMore,
        onRetry: reloadInbox,
      }}
      open={conversationId !== null || newUserId !== null}
      conversationKey={conversationId ?? newUserId ?? 'none'}
      userId={userId}
      userContext={userContext}
      conversation={{
        status: paneStatus,
        person,
        conversationStatus: row?.status ?? null,
        blockedUntil: row?.blockedUntil ?? null,
        entries: conversation.entries,
        online,
        canReply: userId !== null,
        replyState: conversation.replyState,
        onReply: handleReply,
        onRetry: conversation.reload,
        onToggleClosed: () => {
          if (client === null || conversationId === null) return
          const nextStatus = row?.status === 'closed' ? 'open' : 'closed'
          act(() => setConversationStatus(client, conversationId, nextStatus), failed, (current) => ({ ...current, status: nextStatus }))
        },
        onBlock: () => ask({ kind: 'block' }),
        onUnblock: () => ask({ kind: 'unblock' }),
        onHide: (messageId) => ask({ kind: 'hide', messageId }),
        dialogs: (
          <>
            <HideMessageDialog
              open={asking.kind === 'hide'}
              onOpenChange={close}
              reason={reason}
              onReasonChange={setReason}
              pending={pending}
              onConfirm={() => client !== null && asking.kind === 'hide' && act(() => hideMessage(client, asking.messageId, reason.trim()), failed)}
            />
            <BlockUserDialog
              open={asking.kind === 'block'}
              onOpenChange={close}
              period={period}
              onPeriodChange={setPeriod}
              reason={reason}
              onReasonChange={setReason}
              pending={pending}
              onConfirm={() => {
                if (client === null || userId === null) return
                const until = blockUntil(period, Date.now())
                act(() => blockUser(client, userId, until, reason.trim()), failed, (current) => ({ ...current, blockedUntil: until }))
              }}
            />
            <UnblockUserDialog
              open={asking.kind === 'unblock'}
              onOpenChange={close}
              pending={pending}
              onConfirm={() => client !== null && userId !== null && act(() => blockUser(client, userId, null, null), failed, (current) => ({ ...current, blockedUntil: null }))}
            />
          </>
        ),
      }}
    />
  )
}
