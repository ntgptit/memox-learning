import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { listenToInbox, watchConversationPresence } from './support-admin-live'

type Handler = (message: { payload?: unknown }) => void

function fakeClient() {
  const handlers = new Map<string, Handler>()
  const presence: { sync: (() => void) | null; state: Record<string, { name?: string }[]> } = { sync: null, state: {} }
  let statusCallback: ((status: string) => void) | null = null
  const track = vi.fn()
  const channel = {
    on: vi.fn((type: string, filter: { event: string }, handler: Handler) => {
      if (type === 'presence') presence.sync = handler as () => void
      else handlers.set(filter.event, handler)
      return channel
    }),
    subscribe: vi.fn((callback: (status: string) => void) => {
      statusCallback = callback
      return channel
    }),
    presenceState: vi.fn(() => presence.state),
    track,
  }
  const client = {
    realtime: { setAuth: vi.fn(() => Promise.resolve()) },
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(() => Promise.resolve('ok')),
  }
  return { client: client as unknown as SupabaseClient, raw: client, handlers, presence, track, status: (value: string) => statusCallback?.(value) }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('listenToInbox', () => {
  it('sets the token first, joins the private channel and passes on the ids of a signal', async () => {
    const live = fakeClient()
    const onSignal = vi.fn()
    const onStatus = vi.fn()
    listenToInbox(live.client, onSignal, onStatus)
    await flush()
    expect(live.raw.realtime.setAuth).toHaveBeenCalled()
    expect(live.raw.channel).toHaveBeenCalledWith('support:inbox', { config: { private: true } })
    live.handlers.get('message')?.({ payload: { conversation_id: 'c1', message_id: 'm1' } })
    live.handlers.get('status')?.({ payload: { conversation_id: 'c2', status: 'closed' } })
    live.handlers.get('message')?.({ payload: {} })
    expect(onSignal.mock.calls).toEqual([[{ event: 'message', conversationId: 'c1' }], [{ event: 'status', conversationId: 'c2' }]])
  })

  it('reports connecting, then connected, then lost when the channel fails', async () => {
    const live = fakeClient()
    const onStatus = vi.fn()
    listenToInbox(live.client, vi.fn(), onStatus)
    await flush()
    live.status('SUBSCRIBED')
    live.status('CHANNEL_ERROR')
    expect(onStatus.mock.calls.map(([value]) => value)).toEqual(['connecting', 'connected', 'lost'])
  })

  it('reports lost when the token cannot be set, and stops by removing the channel', async () => {
    const failing = fakeClient()
    failing.raw.realtime.setAuth.mockRejectedValueOnce(new Error('no token'))
    const onStatus = vi.fn()
    listenToInbox(failing.client, vi.fn(), onStatus)
    await flush()
    expect(onStatus).toHaveBeenLastCalledWith('lost')

    const live = fakeClient()
    const stop = listenToInbox(live.client, vi.fn(), vi.fn())
    await flush()
    stop()
    expect(live.raw.removeChannel).toHaveBeenCalledOnce()
  })
})

describe('watchConversationPresence', () => {
  it('lists the other agents by name (not me), once each, and announces me when joined', async () => {
    const live = fakeClient()
    const onOthers = vi.fn()
    watchConversationPresence(live.client, 'c1', { id: 'me', name: 'Hoa' }, onOthers)
    await flush()
    expect(live.raw.channel).toHaveBeenCalledWith('support:conv:c1', { config: { private: true, presence: { key: 'me' } } })
    live.status('SUBSCRIBED')
    expect(live.track).toHaveBeenCalledWith({ name: 'Hoa' })
    live.presence.state = { me: [{ name: 'Hoa' }], a2: [{ name: 'Mai' }, { name: 'Mai' }], a3: [{}] }
    live.presence.sync?.()
    expect(onOthers).toHaveBeenLastCalledWith(['Mai'])
  })
})
