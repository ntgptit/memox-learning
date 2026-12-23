// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useSelectedPageScroll } from './use-selected-page-scroll'

afterEach(() => vi.restoreAllMocks())

describe('useSelectedPageScroll', () => {
  it('brings the top of a page into view each time the reader picks one', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    const { rerender } = renderHook(({ id }: { id: string | null }) => useSelectedPageScroll(id), {
      initialProps: { id: null as string | null },
    })
    expect(scrollTo).not.toHaveBeenCalled()
    rerender({ id: 'p-104' })
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 })
    rerender({ id: 'p-104' })
    expect(scrollTo).toHaveBeenCalledTimes(1)
    rerender({ id: 'p-105' })
    expect(scrollTo).toHaveBeenCalledTimes(2)
    rerender({ id: null })
    expect(scrollTo).toHaveBeenCalledTimes(2)
  })
})
