// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useTableRowNavigation } from './use-table-row-navigation'

interface Row {
  id: string
}

const ROWS: Row[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const getId = (row: Row) => row.id

function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = window) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  act(() => {
    target.dispatchEvent(event)
  })
  return event
}

describe('useTableRowNavigation', () => {
  it('knows the open row, its place and both neighbours', () => {
    const { result } = renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId: 'b', getId, onSelect: vi.fn() }))
    expect(result.current).toMatchObject({ current: { id: 'b' }, index: 1, position: 2, total: 3, hasPrev: true, hasNext: true })
  })

  it('has no previous on the first row and no next on the last', () => {
    expect(renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId: 'a', getId, onSelect: vi.fn() })).result.current).toMatchObject({ hasPrev: false, hasNext: true })
    expect(renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId: 'c', getId, onSelect: vi.fn() })).result.current).toMatchObject({ hasPrev: true, hasNext: false })
  })

  it('has neither when no row is open or the open row left the page', () => {
    for (const selectedId of [null, 'gone']) {
      const { result } = renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId, getId, onSelect: vi.fn() }))
      expect(result.current).toMatchObject({ current: null, index: -1, hasPrev: false, hasNext: false })
      result.current.goNext()
      result.current.goPrev()
    }
  })

  it('opens the neighbour rows', () => {
    const onSelect = vi.fn()
    const { result } = renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId: 'b', getId, onSelect }))
    result.current.goPrev()
    result.current.goNext()
    expect(onSelect.mock.calls).toEqual([[{ id: 'a' }], [{ id: 'c' }]])
  })

  it('does not step past either end', () => {
    const onSelect = vi.fn()
    renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId: 'a', getId, onSelect })).result.current.goPrev()
    renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId: 'c', getId, onSelect })).result.current.goNext()
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('moves with ↑ and ↓ only while the inspector sheet is open', () => {
    const onSelect = vi.fn()
    const { rerender } = renderHook(({ keyboard }) => useTableRowNavigation({ rows: ROWS, selectedId: 'b', getId, onSelect, keyboard }), { initialProps: { keyboard: false } })
    press('ArrowDown')
    expect(onSelect).not.toHaveBeenCalled()
    rerender({ keyboard: true })
    expect(press('ArrowDown').defaultPrevented).toBe(true)
    press('ArrowUp')
    expect(onSelect.mock.calls).toEqual([[{ id: 'c' }], [{ id: 'a' }]])
  })

  it('leaves the arrows alone at an end, with a modifier, or while typing in a field', () => {
    const onSelect = vi.fn()
    renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId: 'c', getId, onSelect, keyboard: true }))
    expect(press('ArrowDown').defaultPrevented).toBe(false)
    press('ArrowUp', { shiftKey: true })
    press('ArrowUp', { metaKey: true })
    const input = document.createElement('input')
    document.body.append(input)
    press('ArrowUp', {}, input)
    input.remove()
    expect(onSelect).not.toHaveBeenCalled()
    press('ArrowUp')
    expect(onSelect).toHaveBeenCalledWith({ id: 'b' })
  })

  it('leaves the arrows to a menu, tabs, radio group, alert dialog, list box or combo box that has focus', () => {
    const onSelect = vi.fn()
    renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId: 'b', getId, onSelect, keyboard: true }))
    for (const role of ['menu', 'tablist', 'radiogroup', 'alertdialog', 'listbox', 'combobox']) {
      const owner = document.createElement('div')
      owner.setAttribute('role', role)
      const item = document.createElement('button')
      owner.append(item)
      document.body.append(owner)
      expect(press('ArrowDown', {}, item).defaultPrevented).toBe(false)
      press('ArrowUp', {}, item)
      owner.remove()
    }
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('leaves the arrows to a focused panel that scrolls, but not to one whose overflow is hidden', () => {
    const onSelect = vi.fn()
    renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId: 'b', getId, onSelect, keyboard: true }))
    const panel = document.createElement('div')
    panel.tabIndex = 0
    Object.defineProperty(panel, 'scrollHeight', { configurable: true, value: 800 })
    Object.defineProperty(panel, 'clientHeight', { configurable: true, value: 300 })
    document.body.append(panel)
    panel.style.overflowY = 'auto'
    expect(press('ArrowDown', {}, panel).defaultPrevented).toBe(false)
    expect(onSelect).not.toHaveBeenCalled()
    panel.style.overflowY = 'hidden'
    expect(press('ArrowDown', {}, panel).defaultPrevented).toBe(true)
    expect(onSelect).toHaveBeenCalledWith({ id: 'c' })
    panel.remove()
  })

  it('stops listening once unmounted', () => {
    const onSelect = vi.fn()
    const { unmount } = renderHook(() => useTableRowNavigation({ rows: ROWS, selectedId: 'b', getId, onSelect, keyboard: true }))
    unmount()
    press('ArrowDown')
    expect(onSelect).not.toHaveBeenCalled()
  })
})
