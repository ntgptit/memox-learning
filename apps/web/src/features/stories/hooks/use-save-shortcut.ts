import { useEffect, useEffectEvent } from 'react'

const TYPING =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"], [role="textbox"], [role="searchbox"], [role="combobox"], [role="listbox"], [role="menu"]'

const BLOCKING_OVERLAY = '[role="alertdialog"], [role="menu"], [role="listbox"], [data-slot="popover-content"][data-open]:not([data-term-lookup])'

function isSaveKey(event: KeyboardEvent): boolean {
  if (event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return false
  return event.code === 'KeyS' || event.key.toLowerCase() === 's'
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(TYPING) !== null
}

function hasBlockingOverlay(): boolean {
  if (document.querySelector(BLOCKING_OVERLAY) !== null) return true
  for (const dialog of document.querySelectorAll('[role="dialog"]')) {
    if (dialog.querySelector('[data-slot="term-card"]') === null) return true
  }
  return false
}

export function useSaveShortcut(onSave: (() => void) | null): void {
  const enabled = onSave !== null
  const save = useEffectEvent(() => onSave?.())
  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isSaveKey(event) || isTypingTarget(event.target) || hasBlockingOverlay()) return
      event.preventDefault()
      save()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}
