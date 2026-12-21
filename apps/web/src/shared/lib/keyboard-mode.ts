export type KeyboardMode = 'auto' | 'custom' | 'system'

export const KEYBOARD_MODES: readonly KeyboardMode[] = ['auto', 'custom', 'system']

export const DEFAULT_KEYBOARD_MODE: KeyboardMode = 'auto'

export function isKeyboardMode(value: unknown): value is KeyboardMode {
  return KEYBOARD_MODES.some((mode) => mode === value)
}
