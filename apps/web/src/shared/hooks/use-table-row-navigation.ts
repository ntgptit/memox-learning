import { useCallback, useEffect, useMemo } from 'react'

export interface TableRowNavigationOptions<T> {
  rows: readonly T[]
  selectedId: string | null
  getId: (row: T) => string
  onSelect: (row: T) => void
  keyboard?: boolean
}

export interface TableRowNavigation<T> {
  current: T | null
  index: number
  position: number
  total: number
  hasPrev: boolean
  hasNext: boolean
  goPrev: () => void
  goNext: () => void
}

const OWN_ARROW_KEYS = [
  'input',
  'textarea',
  'select',
  '[role="combobox"]',
  '[role="listbox"]',
  '[role="slider"]',
  '[role="menu"]',
  '[role="menubar"]',
  '[role="tablist"]',
  '[role="radiogroup"]',
  '[role="tree"]',
  '[role="grid"]',
  '[role="alertdialog"]',
].join(', ')

const SCROLLING_OVERFLOW = new Set(['auto', 'scroll', 'overlay'])

function scrollsVertically(element: HTMLElement): boolean {
  if (element.scrollHeight <= element.clientHeight + 1) return false
  const view = element.ownerDocument.defaultView
  return view === null || SCROLLING_OVERFLOW.has(view.getComputedStyle(element).overflowY)
}

function handlesArrowKeys(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target.closest(OWN_ARROW_KEYS) !== null) return true
  return target !== target.ownerDocument.body && target !== target.ownerDocument.documentElement && scrollsVertically(target)
}

export function useTableRowNavigation<T>({ rows, selectedId, getId, onSelect, keyboard = false }: TableRowNavigationOptions<T>): TableRowNavigation<T> {
  const index = useMemo(() => (selectedId === null ? -1 : rows.findIndex((row) => getId(row) === selectedId)), [getId, rows, selectedId])
  const current = index < 0 ? null : (rows[index] ?? null)
  const hasPrev = index > 0
  const hasNext = index >= 0 && index < rows.length - 1

  const goPrev = useCallback(() => {
    const row = index > 0 ? rows[index - 1] : undefined
    if (row !== undefined) onSelect(row)
  }, [index, onSelect, rows])

  const goNext = useCallback(() => {
    const row = index >= 0 ? rows[index + 1] : undefined
    if (row !== undefined) onSelect(row)
  }, [index, onSelect, rows])

  useEffect(() => {
    if (!keyboard) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || handlesArrowKeys(event.target)) return
      if (event.key === 'ArrowUp' && hasPrev) {
        event.preventDefault()
        goPrev()
      } else if (event.key === 'ArrowDown' && hasNext) {
        event.preventDefault()
        goNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goNext, goPrev, hasNext, hasPrev, keyboard])

  return { current, index, position: index + 1, total: rows.length, hasPrev, hasNext, goPrev, goNext }
}
