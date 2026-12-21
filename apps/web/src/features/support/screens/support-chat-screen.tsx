import { useEffect } from 'react'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'

import { MAX_MESSAGE_LENGTH, type ChatEntry, type SendState } from '../domain/support-chat'
import { useReadSupportReplies } from '../hooks/use-read-support-replies'
import { useSupportChat } from '../hooks/use-support-chat'
import { useSupportEnabled } from '../hooks/use-support-enabled'
import { useSupportPush } from '../hooks/use-support-push'
import { SupportChatView } from '../ui/support-chat-view'
import type { ThreadItem } from '../ui/support-thread'

const HOUR_MS = 60 * 60 * 1000

function needsTimeLine(previous: string | null, at: string): boolean {
  if (previous === null) return true
  const a = new Date(previous)
  const b = new Date(at)
  return a.toDateString() !== b.toDateString() || b.getTime() - a.getTime() >= HOUR_MS
}

export function SupportChatScreen() {
  const t = useT()
  const intl = useIntl()
  const { state } = useAuth()
  const userId = state.status === 'signedIn' ? state.session.user.id : null
  const chat = useSupportChat(userId)
  const enabled = useSupportEnabled()
  const push = useSupportPush()
  useReadSupportReplies()

  const newest = chat.entries.reduce<string | null>((latest, entry) => (entry.at !== null && (latest === null || entry.at > latest) ? entry.at : latest), null)
  const { viewed, status } = chat
  useEffect(() => {
    if (status === 'ready') viewed(newest)
  }, [status, newest, viewed])

  const lastOwn = chat.entries.findLast((entry) => entry.kind === 'own')?.id ?? null
  const items: ThreadItem[] = []
  let previous: string | null = null
  for (const entry of chat.entries) {
    if (entry.at !== null && needsTimeLine(previous, entry.at)) {
      items.push({ kind: 'time', id: `time-${entry.id}`, label: intl.formatDate(entry.at, { dateStyle: 'medium', timeStyle: 'short' }) })
    }
    if (entry.at !== null) previous = entry.at
    items.push(itemOf(entry))
  }

  function itemOf(entry: ChatEntry): ThreadItem {
    if (entry.kind === 'system') return { kind: 'system', id: entry.id, text: t(`support.system.${entry.event}` as MessageId) }
    if (entry.kind === 'team') return { kind: 'team', id: entry.id, text: entry.text, sender: entry.senderName }
    const failed = entry.delivery === 'failed'
    const shown = failed || entry.delivery === 'sending' || entry.id === lastOwn
    return {
      kind: 'own',
      id: entry.id,
      text: entry.text,
      hidden: entry.hidden,
      status: shown ? t(`support.delivery.${entry.delivery}`) : null,
      failed,
      failure: failed && entry.failure !== null ? t(`support.failure.${entry.failure}`) : null,
    }
  }

  const blockedUntil = chat.conversation?.blocked_until ?? null
  const lockedReason = !enabled ? t('support.reason.disabled') : reasonText(chat.canSend)
  function reasonText(send: SendState): string | null {
    if (send.ok || send.reason === 'empty' || send.reason === 'too_long') return null
    if (send.reason === 'offline') return t('support.reason.offline')
    if (blockedUntil === null || blockedUntil === 'infinity') return t('support.reason.blockedForGood')
    return t('support.reason.blocked', { until: intl.formatDate(blockedUntil, { dateStyle: 'medium', timeStyle: 'short' }) })
  }

  return (
    <SupportChatView
      status={chat.status}
      items={items}
      hasOlder={chat.hasOlder}
      draft={chat.draft}
      maxLength={MAX_MESSAGE_LENGTH}
      canSend={enabled && chat.canSend.ok}
      lockedReason={lockedReason}
      pushOffer={(push.state === 'prompt' || push.failed) && chat.entries.length > 0 ? { failed: push.failed, onEnable: push.enable } : null}
      onLoadOlder={chat.loadOlder}
      onDraft={chat.setDraft}
      onSend={() => enabled && chat.send()}
      onRetry={chat.retry}
      onDiscard={chat.discard}
    />
  )
}
