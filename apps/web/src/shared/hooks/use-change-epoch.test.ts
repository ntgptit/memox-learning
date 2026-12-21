// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useChangeEpoch } from './use-change-epoch'

describe('useChangeEpoch', () => {
  it('keeps epoch 0 for the first signature and bumps it on every later change', () => {
    const { result, rerender } = renderHook(({ signature }: { signature: string | null }) => useChangeEpoch(signature), {
      initialProps: { signature: null as string | null },
    })
    expect(result.current).toBe(0)
    rerender({ signature: 'A,B' })
    expect(result.current).toBe(0)
    rerender({ signature: 'A,B' })
    expect(result.current).toBe(0)
    rerender({ signature: 'A' })
    expect(result.current).toBe(1)
    rerender({ signature: null })
    expect(result.current).toBe(1)
    rerender({ signature: 'A,C' })
    expect(result.current).toBe(2)
  })
})
