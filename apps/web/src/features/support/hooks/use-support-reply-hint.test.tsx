// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => ({ rpc }) }))

import { useSupportReplyHint } from './use-support-reply-hint'

beforeEach(() => {
  rpc.mockReset()
  localStorage.clear()
})

describe('useSupportReplyHint', () => {
  it('is empty (the built-in text) until the setting says otherwise', async () => {
    rpc.mockResolvedValue({ data: { 'support.reply_hint': '' }, error: null })
    const { result } = renderHook(() => useSupportReplyHint())
    await waitFor(() => expect(rpc).toHaveBeenCalled())
    expect(result.current).toBe('')
  })

  it('shows the sentence of the setting and keeps it for the next visit', async () => {
    rpc.mockResolvedValue({ data: { 'support.reply_hint': '  Trả lời trong 1 giờ  ' }, error: null })
    const first = renderHook(() => useSupportReplyHint())
    await waitFor(() => expect(first.result.current).toBe('Trả lời trong 1 giờ'))
    rpc.mockReturnValue(new Promise(() => undefined))
    const second = renderHook(() => useSupportReplyHint())
    expect(second.result.current).toBe('Trả lời trong 1 giờ')
  })
})
