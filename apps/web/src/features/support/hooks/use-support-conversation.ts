import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { newId } from '@/shared/lib/ids'
import { createLogger } from '@/shared/logging/logger'

import { listMessages, markConversationRead, replyToUser } from '../data/support-admin-rpc'
import { toAgentEntries, type AdminMessage, type AgentEntry } from '../domain/support-admin'
import type { LiveSignal } from './use-support-live'

const log = createLogger('support-conversation')
const PAGE = 50

export type ReplyState = 'idle' | 'sending' | 'failed'

export interface SupportConversation {
  status: 'loading' | 'ready' | 'error'
  entries: readonly AgentEntry[]
  reply: (body: string) => Promise<boolean>
  replyState: ReplyState
  reload: () => void
}

export function useSupportConversation(input: { conversationId: string | null; userId: string | null; online: boolean; signal: LiveSignal | null; onRead: () => void }): SupportConversation {
  const { conversationId, userId, online, signal, onRead } = input
  const [messages, setMessages] = useState<readonly AdminMessage[]>([])
  const [status, setStatus] = useState<SupportConversation['status']>('loading')
  const [replyState, setReplyState] = useState<ReplyState>('idle')
  const [version, setVersion] = useState(0)
  const latest = useRef(0)
  const pending = useRef<{ id: string; body: string } | null>(null)
  const markedRef = useRef<string | null>(null)
  const signalN = signal !== null && signal.conversationId === conversationId ? signal.n : 0

  const [shown, setShown] = useState(conversationId)
  if (shown !== conversationId) {
    setShown(conversationId)
    setMessages([])
    setStatus('loading')
    setReplyState('idle')
  }

  useEffect(() => {
    pending.current = null
    markedRef.current = null
  }, [conversationId])

  useEffect(() => {
    const client = getSupabaseClient()
    if (conversationId === null || !online || client === null) return
    latest.current += 1
    const run = latest.current
    listMessages(client, conversationId, null, PAGE).then(
      (page) => {
        if (run !== latest.current) return
        setMessages(page)
        setStatus('ready')
      },
      (error: unknown) => {
        if (run !== latest.current) return
        log.warn('reading a support conversation failed', error)
        setStatus('error')
      },
    )
  }, [conversationId, online, signalN, version])

  const entries = useMemo(() => toAgentEntries(messages), [messages])
  const newest = messages.reduce<string | null>((top, message) => (top === null || message.createdAt > top ? message.createdAt : top), null)

  useEffect(() => {
    const client = getSupabaseClient()
    if (conversationId === null || newest === null || client === null || !online || markedRef.current === newest) return
    markedRef.current = newest
    markConversationRead(client, conversationId).then(onRead, (error: unknown) => log.warn('marking a support conversation read failed', error))
  }, [conversationId, newest, online, onRead])

  const reply = useCallback(
    async (body: string): Promise<boolean> => {
      const client = getSupabaseClient()
      const text = body.trim()
      if (client === null || userId === null || text === '') return false
      const id = pending.current !== null && pending.current.body === text ? pending.current.id : newId()
      pending.current = { id, body: text }
      setReplyState('sending')
      try {
        await replyToUser(client, userId, id, text)
        pending.current = null
        setReplyState('idle')
        setVersion((current) => current + 1)
        return true
      } catch (error) {
        log.warn('sending a support reply failed', error)
        setReplyState('failed')
        return false
      }
    },
    [userId],
  )

  const reload = useCallback(() => setVersion((current) => current + 1), [])
  return { status, entries, reply, replyState, reload }
}
