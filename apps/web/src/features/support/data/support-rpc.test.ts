import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { SendSupportMessageError, sendSupportMessage } from './support-rpc'

function client(result: unknown): { client: SupabaseClient; rpc: ReturnType<typeof vi.fn> } {
  const rpc = vi.fn(() => (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)))
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

describe('sendSupportMessage', () => {
  it('calls the routine with the id made on the device and the text', async () => {
    const { client: supabase, rpc } = client({ data: { duplicate: false, status: 'open' }, error: null })
    expect(await sendSupportMessage(supabase, 'id-1', 'hello')).toEqual({ duplicate: false })
    expect(rpc).toHaveBeenCalledWith('fc_support_send_message', { p_id: 'id-1', p_body: 'hello' })
  })

  it('tells a retry that was already saved', async () => {
    const { client: supabase } = client({ data: { duplicate: true, status: 'open' }, error: null })
    expect(await sendSupportMessage(supabase, 'id-1', 'hello')).toEqual({ duplicate: true })
  })

  it.each([
    ['SP002', 'rate_limited'],
    ['SP003', 'disabled'],
    ['22023', 'invalid'],
    ['', 'network'],
  ])('turns the server code %j into %s', async (code, failure) => {
    const { client: supabase } = client({ data: null, error: { code, message: 'no', details: null } })
    await expect(sendSupportMessage(supabase, 'id-1', 'x')).rejects.toMatchObject({ failure })
  })

  it('carries the end of a block', async () => {
    const { client: supabase } = client({ data: null, error: { code: 'SP001', message: 'sending is blocked', details: '2026-11-26 10:00:00+00' } })
    const error = await sendSupportMessage(supabase, 'id-1', 'x').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(SendSupportMessageError)
    expect(error).toMatchObject({ failure: 'blocked', blockedUntil: '2026-11-26 10:00:00+00' })
  })

  it('reads a request that never got an answer as the network', async () => {
    const { client: supabase } = client(new TypeError('Failed to fetch'))
    await expect(sendSupportMessage(supabase, 'id-1', 'x')).rejects.toMatchObject({ failure: 'network' })
  })
})
