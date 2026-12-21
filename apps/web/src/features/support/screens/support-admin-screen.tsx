import { useCallback, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { blockUser, hideMessage, setConversationStatus } from '../data/support-admin-rpc'
import { blockUntil, personName, type BlockPeriod, type InboxFilter } from '../domain/support-admin'
import { useSupportConversation } from '../hooks/use-support-conversation'
import { useSupportInbox } from '../hooks/use-support-inbox'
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
  const row = inbox.rows.find((candidate) => candidate.id === conversationId) ?? null
  const userId = row?.userId ?? newUserId
  const reloadInbox = inbox.reload
  const conversation = useSupportConversation({ conversationId, userId, online, signal, onRead: reloadInbox })
  const userContext = useSupportUserContext(userId)
  const [asking, setAsking] = useState<Asking>({ kind: 'none' })
  const [reason, setReason] = useState('')
  const [period, setPeriod] = useState<BlockPeriod>('day')
  const [pending, setPending] = useState(false)

  const act = useCallback(
    (action: () => Promise<void>, failed: string) => {
      setPending(true)
      action()
        .then(() => {
          setAsking({ kind: 'none' })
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
        onReply: conversation.reply,
        onRetry: conversation.reload,
        onToggleClosed: () => client !== null && conversationId !== null && act(() => setConversationStatus(client, conversationId, row?.status === 'closed' ? 'open' : 'closed'), failed),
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
              onConfirm={() => client !== null && userId !== null && act(() => blockUser(client, userId, blockUntil(period, Date.now()), reason.trim()), failed)}
            />
            <UnblockUserDialog open={asking.kind === 'unblock'} onOpenChange={close} pending={pending} onConfirm={() => client !== null && userId !== null && act(() => blockUser(client, userId, null, null), failed)} />
          </>
        ),
      }}
    />
  )
}
