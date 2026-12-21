export type HapticKind = 'tick' | 'hold' | 'success' | 'error'

export const HAPTIC_PATTERNS: Readonly<Record<HapticKind, number | readonly number[]>> = {
  tick: 8,
  hold: 12,
  success: 20,
  error: [40, 60, 40],
}

export function haptic(kind: HapticKind): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  try {
    const pattern = HAPTIC_PATTERNS[kind]
    navigator.vibrate(typeof pattern === 'number' ? pattern : [...pattern])
  } catch {
  }
}
