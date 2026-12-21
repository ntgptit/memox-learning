import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'

export type LiveStatus = 'connecting' | 'connected' | 'lost'

export interface InboxSignal {
  event: 'message' | 'status'
  conversationId: string
}

export function listenToInbox(client: SupabaseClient, onSignal: (signal: InboxSignal) => void, onStatus: (status: LiveStatus) => void): () => void {
  let channel: RealtimeChannel | null = null
  let stopped = false
  const signal = (event: InboxSignal['event']) => (message: { payload?: unknown }) => {
    const id = (message.payload as { conversation_id?: unknown } | undefined)?.conversation_id
    if (typeof id === 'string') onSignal({ event, conversationId: id })
  }
  onStatus('connecting')
  client.realtime.setAuth().then(
    () => {
      if (stopped) return
      channel = client
        .channel('support:inbox', { config: { private: true } })
        .on('broadcast', { event: 'message' }, signal('message'))
        .on('broadcast', { event: 'status' }, signal('status'))
        .subscribe((status) => {
          if (stopped) return
          onStatus(status === 'SUBSCRIBED' ? 'connected' : 'lost')
        })
    },
    () => onStatus('lost'),
  )
  return () => {
    stopped = true
    if (channel !== null) void client.removeChannel(channel)
  }
}

export function watchConversationPresence(client: SupabaseClient, conversationId: string, me: { id: string; name: string }, onOthers: (names: string[]) => void): () => void {
  let channel: RealtimeChannel | null = null
  let stopped = false
  client.realtime.setAuth().then(() => {
    if (stopped) return
    const joined = client.channel(`support:conv:${conversationId}`, { config: { private: true, presence: { key: me.id } } })
    channel = joined
    joined
      .on('presence', { event: 'sync' }, () => {
        const state = joined.presenceState<{ name?: string }>()
        const names = Object.entries(state)
          .filter(([key]) => key !== me.id)
          .flatMap(([, metas]) => metas.map((meta) => meta.name))
          .filter((name): name is string => typeof name === 'string' && name !== '')
        onOthers([...new Set(names)])
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' && !stopped) void joined.track({ name: me.name })
      })
  }, () => undefined)
  return () => {
    stopped = true
    if (channel !== null) void client.removeChannel(channel)
  }
}
