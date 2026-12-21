import { MAX_PAUSE_MS, PAUSE_STEP_MS } from '@/features/preferences'

export const PAUSE_CHOICES: readonly number[] = Array.from({ length: MAX_PAUSE_MS / PAUSE_STEP_MS + 1 }, (_, index) => index * PAUSE_STEP_MS)

export function nextCardIndex(index: number, count: number, repeat: boolean): number | null {
  if (count <= 0) return null
  if (index + 1 < count) return index + 1
  return repeat ? 0 : null
}
