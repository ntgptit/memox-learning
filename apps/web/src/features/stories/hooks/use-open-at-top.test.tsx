import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

import { useOpenAtTop } from './use-open-at-top'

beforeEach(() => {
  window.scrollTo = vi.fn() as typeof window.scrollTo
})

it('puts the page at the top when a chapter opens, once per chapter (AC-ST25)', () => {
  const { rerender } = renderHook(({ chapterId }) => useOpenAtTop(chapterId), { initialProps: { chapterId: 'c1' } })
  expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'instant' })
  rerender({ chapterId: 'c1' })
  expect(window.scrollTo).toHaveBeenCalledTimes(1)
  rerender({ chapterId: 'c2' })
  expect(window.scrollTo).toHaveBeenCalledTimes(2)
})
