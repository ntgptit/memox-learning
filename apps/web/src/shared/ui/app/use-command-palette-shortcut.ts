import { useEffect } from 'react'

export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? navigator.userAgent
  return /mac|iphone|ipad|ipod/i.test(platform)
}

export function commandPaletteShortcutLabel(): string {
  return isApplePlatform() ? '⌘K' : 'Ctrl K'
}

function isEditorTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (target.tagName === 'TEXTAREA') return true
  return target.closest('[contenteditable="true"], [contenteditable=""]') !== null
}

function hasOtherDialogOpen(): boolean {
  if (typeof document === 'undefined') return false
  return document.querySelector('[role="dialog"], [role="alertdialog"]') !== null
}

export function isCommandPaletteKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.repeat || event.isComposing) return false
  if (event.altKey || event.shiftKey) return false
  if (!event.metaKey && !event.ctrlKey) return false
  return event.key.toLowerCase() === 'k' || event.code === 'KeyK'
}

export function useCommandPaletteShortcut({ open, onToggle, disabled = false }: { open: boolean; onToggle: () => void; disabled?: boolean }): void {
  useEffect(() => {
    if (disabled) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isCommandPaletteKey(event)) return
      if (!open && (hasOtherDialogOpen() || isEditorTarget(event.target))) return
      event.preventDefault()
      onToggle()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [disabled, onToggle, open])
}
