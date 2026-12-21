import { useEffect, useRef } from 'react'

const OVERLAY = '[role="dialog"], [role="alertdialog"], [data-slot="sheet-content"][data-open], [data-slot="dropdown-menu-content"][data-open], [data-slot="popover-content"][data-open]'
const TYPING = 'input, textarea, select, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="slider"], [data-slot="popover-content"]'
const ACTIVATABLE = 'button, a, [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="checkbox"], [role="switch"]'

export function isSessionKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return false
  if (typeof document !== 'undefined' && document.querySelector(OVERLAY) !== null) return false
  const target = event.target
  if (!(target instanceof Element)) return true
  if ((event.key === ' ' || event.key === 'Enter') && target.closest(ACTIVATABLE) !== null) return false
  if (target instanceof HTMLElement && target.isContentEditable) return false
  return target.closest(TYPING) === null
}

export function isListenKey(event: KeyboardEvent): boolean {
  return event.key === 'r' || event.key === 'R'
}

export function useSessionKeys(onKey: (event: KeyboardEvent) => boolean): void {
  const latest = useRef(onKey)
  useEffect(() => {
    latest.current = onKey
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (isSessionKey(event) && latest.current(event)) event.preventDefault()
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}
