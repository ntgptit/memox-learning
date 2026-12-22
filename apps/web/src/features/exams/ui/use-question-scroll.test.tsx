import { renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { usePageTopOnChange } from './use-question-scroll'

afterEach(() => vi.restoreAllMocks())

it('goes to the top of the page for the next question, not on load or a redraw', () => {
  const toTop = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  const { rerender } = renderHook(({ pageKey }) => usePageTopOnChange(pageKey), { initialProps: { pageKey: null as string | null } })
  rerender({ pageKey: 'q1' })
  rerender({ pageKey: 'q1' })
  expect(toTop).not.toHaveBeenCalled()
  rerender({ pageKey: 'q2' })
  expect(toTop).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'instant' })
})
