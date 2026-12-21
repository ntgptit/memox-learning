import { useState, type KeyboardEvent } from 'react'

import type { KeyboardMode } from '@/shared/lib/keyboard-mode'

function fingerIsMainPointer(): boolean {
  return typeof window.matchMedia !== 'function' || window.matchMedia('(pointer: coarse)').matches
}

function isTypedKey(event: KeyboardEvent): boolean {
  return event.key.length === 1 || event.key === 'Process' || event.key === 'Unidentified' || event.key === 'Backspace' || event.key === 'Enter'
}

export function useVirtualKeyboard(mode: KeyboardMode | null, supported: boolean) {
  const [byHand, setByHand] = useState<boolean | null>(null)
  const effective = mode ?? 'auto'
  const available = supported && effective !== 'system'
  const opensByDefault = effective === 'custom' || fingerIsMainPointer()
  const isOpen = available && (byHand ?? opensByDefault)
  return {
    available,
    isOpen,
    toggle: () => setByHand(!isOpen),
    inputMode: isOpen ? ('none' as const) : undefined,
    onFieldKeyDown: (event: KeyboardEvent) => {
      if (isOpen && effective === 'auto' && isTypedKey(event)) setByHand(false)
    },
  }
}
