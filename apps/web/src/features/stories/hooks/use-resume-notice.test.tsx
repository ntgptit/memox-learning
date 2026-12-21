import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetToasts, useToasts } from '@/shared/hooks/use-toast'

import type { ReadingAnchor } from './use-reading-anchor'
import { RESUME_TINT_MS, useResumeNotice } from './use-resume-notice'

function notice(anchor: ReadingAnchor) {
  return renderHook((props: { anchor: ReadingAnchor }) => ({ tint: useResumeNotice(props.anchor, 'Resumed', 'From start'), toasts: useToasts() }), {
    initialProps: { anchor },
  })
}

describe('useResumeNotice (STY-19)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    resetToasts()
  })

  it('says nothing when the chapter opened at its start', () => {
    const view = notice({ resumed: false, resumedBlockId: null, progress: 0, startOver: vi.fn(), jumpTo: vi.fn() })
    expect(view.result.current).toEqual({ tint: null, toasts: [] })
  })

  it('tints the resumed line for a moment and offers to start the chapter over', () => {
    const startOver = vi.fn()
    const view = notice({ resumed: true, resumedBlockId: 'b3', progress: 0.4, startOver, jumpTo: vi.fn() })
    expect(view.result.current.tint).toBe('b3')
    const [toast] = view.result.current.toasts
    expect(toast).toMatchObject({ title: 'Resumed', actionProps: { children: 'From start' } })
    toast?.actionProps?.onClick()
    expect(startOver).toHaveBeenCalledOnce()
    act(() => {
      vi.advanceTimersByTime(RESUME_TINT_MS)
    })
    expect(view.result.current.tint).toBeNull()
  })

  it('closes the notice once the learner starts over', () => {
    const view = notice({ resumed: true, resumedBlockId: 'b3', progress: 0.4, startOver: vi.fn(), jumpTo: vi.fn() })
    view.rerender({ anchor: { resumed: false, resumedBlockId: null, progress: 0, startOver: vi.fn(), jumpTo: vi.fn() } })
    expect(view.result.current).toEqual({ tint: null, toasts: [] })
  })
})
