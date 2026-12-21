// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const read = vi.fn()
let inbox: { status: string; items: { id: string; kind: string; read: boolean }[]; read: typeof read }
vi.mock('@/features/notifications', () => ({ useInbox: () => inbox }))

import { useReadSupportReplies } from './use-read-support-replies'

beforeEach(() => {
  read.mockReset()
  inbox = { status: 'ready', items: [], read }
})

describe('useReadSupportReplies', () => {
  it('marks the unread replies of the team read, and nothing else', () => {
    inbox.items = [
      { id: 'a', kind: 'support.reply', read: false },
      { id: 'b', kind: 'support.reply', read: true },
      { id: 'c', kind: 'class.invite', read: false },
    ]
    renderHook(() => useReadSupportReplies())
    expect(read).toHaveBeenCalledTimes(1)
    expect(read).toHaveBeenCalledWith('a')
  })

  it('waits until the inbox is read', () => {
    inbox = { status: 'loading', items: [{ id: 'a', kind: 'support.reply', read: false }], read }
    renderHook(() => useReadSupportReplies())
    expect(read).not.toHaveBeenCalled()
  })
})
