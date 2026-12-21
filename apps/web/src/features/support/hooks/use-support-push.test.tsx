// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { PushRegistration } from '@/infrastructure/push/push-registration'

import { useSupportPush } from './use-support-push'

function registration(overrides: Partial<PushRegistration>): PushRegistration {
  return { state: async () => 'prompt', enable: async () => 'on', disable: async () => undefined, ...overrides }
}

describe('useSupportPush', () => {
  it('offers push while the permission has not been asked, and does not ask on its own', async () => {
    const enable = vi.fn(async () => 'on' as const)
    const { result } = renderHook(() => useSupportPush(registration({ enable })))
    await waitFor(() => expect(result.current.state).toBe('prompt'))
    expect(enable).not.toHaveBeenCalled()
  })

  it('turns push on when the person presses the button', async () => {
    const enable = vi.fn(async () => 'on' as const)
    const reg = registration({ enable })
    const { result } = renderHook(() => useSupportPush(reg))
    await waitFor(() => expect(result.current.state).toBe('prompt'))
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('on'))
  })

  it('registers a device that already allows push, silently', async () => {
    const enable = vi.fn(async () => 'on' as const)
    const reg = registration({ state: async () => 'granted', enable })
    const { result } = renderHook(() => useSupportPush(reg))
    await waitFor(() => expect(result.current.state).toBe('on'))
    expect(enable).toHaveBeenCalledTimes(1)
  })

  it('offers nothing when the person said no or the device cannot', async () => {
    const reg = registration({ state: async () => 'denied' })
    const { result } = renderHook(() => useSupportPush(reg))
    await waitFor(() => expect(result.current.state).toBe('denied'))
  })

  it('keeps the offer and says so when turning on fails', async () => {
    const reg = registration({ enable: async () => { throw new Error('offline') } })
    const { result } = renderHook(() => useSupportPush(reg))
    await waitFor(() => expect(result.current.state).toBe('prompt'))
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.failed).toBe(true))
    expect(result.current.state).toBe('prompt')
  })

  it('does not register the device after the chat closed', async () => {
    let answer!: (state: 'granted') => void
    const enable = vi.fn(async () => 'on' as const)
    const reg = registration({ state: () => new Promise((resolve) => (answer = resolve)), enable })
    const { unmount } = renderHook(() => useSupportPush(reg))
    unmount()
    await act(async () => answer('granted'))
    expect(enable).not.toHaveBeenCalled()
  })

  it('offers a retry when permission is granted but registering with the server failed', async () => {
    const enable = vi.fn<PushRegistration['enable']>(async () => Promise.reject(new Error('offline')))
    const reg = registration({ state: async () => 'granted', enable })
    const { result } = renderHook(() => useSupportPush(reg))
    await waitFor(() => expect(result.current.failed).toBe(true))
    expect(result.current.state).toBe('granted')
    enable.mockResolvedValueOnce('on')
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('on'))
    expect(result.current.failed).toBe(false)
  })
})
