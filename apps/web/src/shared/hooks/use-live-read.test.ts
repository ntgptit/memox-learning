// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { clearReadCache, useLiveRead, type TableChangeSource } from './use-live-read'

function fakeSource() {
  const listeners: { tables: string[]; onChange: () => void }[] = []
  const source: TableChangeSource = {
    onChangeWithCallback(handler, options) {
      const entry = { tables: options.tables, onChange: () => void handler.onChange() }
      listeners.push(entry)
      return () => listeners.splice(listeners.indexOf(entry), 1)
    },
  }
  const change = (table: string) => {
    for (const listener of [...listeners]) if (listener.tables.includes(table)) listener.onChange()
  }
  return { source, change, listeners }
}

describe('useLiveRead', () => {
  it('shows the last data of a cache key at once on the next mount, then reads again; clearing forgets it', async () => {
    const { source } = fakeSource()
    let value = 1
    const read = () => renderHook(() => useLiveRead(source, async () => value, ['decks'], undefined, null, 'deck:a'))
    const first = read()
    await waitFor(() => expect(first.result.current).toEqual({ status: 'ready', data: 1 }))
    first.unmount()

    value = 2
    const second = read()
    expect(second.result.current).toEqual({ status: 'ready', data: 1 })
    await waitFor(() => expect(second.result.current).toEqual({ status: 'ready', data: 2 }))
    second.unmount()

    clearReadCache()
    const third = read()
    expect(third.result.current).toEqual({ status: 'loading' })
  })

  it('stays loading without a database', () => {
    const { result } = renderHook(() => useLiveRead(null, async () => 1, ['decks']))
    expect(result.current).toEqual({ status: 'loading' })
  })

  it('reads at once and again when a watched table changes', async () => {
    const { source, change } = fakeSource()
    let value = 1
    const load = vi.fn(async () => value)
    const { result } = renderHook(() => useLiveRead(source, load, ['decks', 'cards']))
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', data: 1 }))

    value = 2
    act(() => change('cards'))
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', data: 2 }))
    act(() => change('languages'))
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('keeps the newest read when an older one finishes last', async () => {
    const { source, change } = fakeSource()
    const resolvers: ((value: string) => void)[] = []
    const load = () => new Promise<string>((resolve) => resolvers.push(resolve))
    const { result } = renderHook(() => useLiveRead(source, load, ['decks']))
    act(() => change('decks'))
    act(() => resolvers[1]?.('new'))
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', data: 'new' }))
    act(() => resolvers[0]?.('old'))
    await Promise.resolve()
    expect(result.current).toEqual({ status: 'ready', data: 'new' })
  })

  it('reports a failed read and stops listening on unmount', async () => {
    const { source, listeners } = fakeSource()
    const { result, unmount } = renderHook(() => useLiveRead(source, () => Promise.reject(new Error('boom')), ['decks']))
    await waitFor(() => expect(result.current.status).toBe('error'))
    unmount()
    expect(listeners).toHaveLength(0)
  })
})
