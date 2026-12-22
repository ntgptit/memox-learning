// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AudioBackgroundPolicy } from '@/shared/lib/audio-background'

import { useAudioBackground } from './use-audio-background'

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => {
  Reflect.deleteProperty(document, 'visibilityState')
})

describe('useAudioBackground', () => {
  it('keeps playing unless a policy is given', () => {
    const hold = vi.fn()
    const { result } = renderHook(() => useAudioBackground({ hold }))
    setVisibility('hidden')
    expect(hold).not.toHaveBeenCalled()
    expect(result.current.mayStart()).toBe(true)
  })

  it('holds once per hide, not on return, and stops listening after unmount', () => {
    const hold = vi.fn()
    const { result, unmount } = renderHook(() => useAudioBackground({ hold, policy: 'pause-and-hold' }))
    setVisibility('hidden')
    expect(hold).toHaveBeenCalledOnce()
    expect(result.current.mayStart()).toBe(false)
    setVisibility('visible')
    expect(hold).toHaveBeenCalledOnce()
    expect(result.current.mayStart()).toBe(true)
    unmount()
    setVisibility('hidden')
    expect(hold).toHaveBeenCalledOnce()
  })

  it('follows a changed policy and the latest hold', () => {
    const first = vi.fn()
    const second = vi.fn()
    const initialProps: { hold: () => void; policy: AudioBackgroundPolicy } = { hold: first, policy: 'keep-playing' }
    const { rerender } = renderHook((props) => useAudioBackground(props), { initialProps })
    rerender({ hold: second, policy: 'pause-and-hold' })
    setVisibility('hidden')
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledOnce()
  })
})
