import { create } from 'zustand'

import type { PendingMessage, SendFailure } from '../domain/support-chat'

interface PendingMessagesState {
  ownerId: string | null
  messages: PendingMessage[]
  bind: (ownerId: string | null) => void
  add: (message: { id: string; body: string; createdAt: number }) => void
  markSending: (id: string) => void
  markSent: (id: string) => void
  markFailed: (id: string, failure: SendFailure) => void
  remove: (id: string) => void
}

const update = (messages: PendingMessage[], id: string, change: Partial<PendingMessage>) => messages.map((message) => (message.id === id ? { ...message, ...change } : message))

export const usePendingMessagesStore = create<PendingMessagesState>((set) => ({
  ownerId: null,
  messages: [],
  bind: (ownerId) => set((state) => (state.ownerId === ownerId ? state : { ownerId, messages: [] })),
  add: (message) => set((state) => ({ messages: [...state.messages, { ...message, state: 'sending', failure: null }] })),
  markSending: (id) => set((state) => ({ messages: update(state.messages, id, { state: 'sending', failure: null }) })),
  markSent: (id) => set((state) => ({ messages: update(state.messages, id, { state: 'sent', failure: null }) })),
  markFailed: (id, failure) => set((state) => ({ messages: update(state.messages, id, { state: 'failed', failure }) })),
  remove: (id) => set((state) => ({ messages: state.messages.filter((message) => message.id !== id) })),
}))
