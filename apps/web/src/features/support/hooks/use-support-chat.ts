import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { newId } from '@/shared/lib/ids'
import { createLogger } from '@/shared/logging/logger'

import { PAGE_SIZE, readSupportChat, recordRead, SUPPORT_TABLES } from '../data/support-repository'
import { clearDraft, readDraft, writeDraft } from '../data/support-draft'
import { SendSupportMessageError, sendSupportMessage } from '../data/support-rpc'
import {
  buildTranscript,
  sendState,
  type ChatEntry,
  type SendFailure,
  type SendState,
  type SupportConversationRow,
} from '../domain/support-chat'
import { usePendingMessagesStore } from '../stores/pending-messages-store'

const log = createLogger('support-chat')

const READ_MARK_DELAY_MS = 1000

export interface SupportChat {
  status: 'loading' | 'ready' | 'error'
  conversation: SupportConversationRow | null
  entries: ChatEntry[]
  hasOlder: boolean
  loadOlder: () => void
  draft: string
  setDraft: (text: string) => void
  canSend: SendState
  send: () => void
  retry: (id: string) => void
  discard: (id: string) => void
  viewed: (newestCreatedAt: string | null) => void
}

export function useSupportChat(userId: string | null): SupportChat {
  const database = useLocalDatabase()
  const online = useOnlineStatus()
  const [limit, setLimit] = useState(PAGE_SIZE)
  const snapshot = useLiveRead(database, (db) => readSupportChat(db, limit), SUPPORT_TABLES, 50, limit)
  const pending = usePendingMessagesStore((state) => state.messages)
  const [draft, setDraftState] = useState(() => (userId === null ? '' : readDraft(userId)))
  const [now, setNow] = useState(() => Date.now())

  const [draftOwner, setDraftOwner] = useState(userId)
  if (draftOwner !== userId) {
    setDraftOwner(userId)
    setDraftState(userId === null ? '' : readDraft(userId))
  }
  useEffect(() => {
    usePendingMessagesStore.getState().bind(userId)
  }, [userId])

  const data = snapshot.status === 'ready' ? snapshot.data : null
  const conversation = data?.conversation ?? null
  const messages = data?.messages
  const entries = useMemo(() => buildTranscript(messages ?? [], pending, conversation), [messages, pending, conversation])

  useEffect(() => {
    if (messages === undefined) return
    const store = usePendingMessagesStore.getState()
    const arrived = new Set(messages.map((row) => row.id))
    for (const message of store.messages) if (arrived.has(message.id)) store.remove(message.id)
  }, [messages])

  const canSend = useMemo(() => sendState({ text: draft, online, conversation, nowMs: now }), [draft, online, conversation, now])

  const setDraft = useCallback(
    (text: string) => {
      setNow(Date.now())
      setDraftState(text)
      if (userId !== null) writeDraft(userId, text)
    },
    [userId],
  )

  const deliver = useCallback(
    async (id: string, body: string) => {
      const store = usePendingMessagesStore.getState()
      const client = getSupabaseClient()
      if (client === null) {
        store.markFailed(id, 'network')
        return
      }
      try {
        await sendSupportMessage(client, id, body)
        store.markSent(id)
        if (userId !== null && readDraft(userId).trim() === body) clearDraft(userId)
      } catch (error) {
        const failure: SendFailure = error instanceof SendSupportMessageError ? error.failure : 'network'
        log.warn(`sending a support message failed (${failure})`)
        store.markFailed(id, failure)
      }
    },
    [userId],
  )

  const send = useCallback(() => {
    const body = draft.trim()
    if (!sendState({ text: draft, online, conversation, nowMs: Date.now() }).ok) return
    const id = newId()
    usePendingMessagesStore.getState().add({ id, body, createdAt: Date.now() })
    setDraftState('')
    void deliver(id, body)
  }, [conversation, deliver, draft, online])

  const retry = useCallback(
    (id: string) => {
      const store = usePendingMessagesStore.getState()
      const message = store.messages.find((candidate) => candidate.id === id)
      if (message === undefined || message.state !== 'failed' || !online) return
      store.markSending(id)
      void deliver(id, message.body)
    },
    [deliver, online],
  )

  const discard = useCallback((id: string) => usePendingMessagesStore.getState().remove(id), [])

  const markedRef = useRef<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const nextRef = useRef<string | null>(null)
  const readThrough = conversation?.user_read_at ?? null
  const flush = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    timerRef.current = null
    const through = nextRef.current
    nextRef.current = null
    if (through === null || database === null || (markedRef.current !== null && through <= markedRef.current)) return
    markedRef.current = through
    recordRead(database, through).catch((error: unknown) => log.warn('queueing a support read mark failed', error))
  }, [database])
  const viewed = useCallback(
    (newestCreatedAt: string | null) => {
      if (newestCreatedAt === null || (readThrough !== null && newestCreatedAt <= readThrough)) return
      if (markedRef.current !== null && newestCreatedAt <= markedRef.current) return
      nextRef.current = newestCreatedAt
      if (timerRef.current !== null) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(flush, READ_MARK_DELAY_MS)
    },
    [flush, readThrough],
  )
  useEffect(() => flush, [flush])

  const loadOlder = useCallback(() => setLimit((current) => current + PAGE_SIZE), [])

  return {
    status: snapshot.status,
    conversation,
    entries,
    hasOlder: data?.hasOlder ?? false,
    loadOlder,
    draft,
    setDraft,
    canSend,
    send,
    retry,
    discard,
    viewed,
  }
}

