import { useCallback, useState } from 'react'

export const EBOOK_FONT_SCALES = [0.85, 0.925, 1, 1.1, 1.2, 1.3] as const
export const DEFAULT_EBOOK_FONT_SCALE = 1

const STORAGE_KEY = 'memox:ebook-font-scale:v1'

export interface EbookFontScaleControls {
  scale: number
  scalePercent: number
  canSmaller: boolean
  canLarger: boolean
  isDefault: boolean
  onSmaller: () => void
  onLarger: () => void
  onReset: () => void
}

function nearestScaleIndex(value: number): number {
  let bestIdx = EBOOK_FONT_SCALES.indexOf(DEFAULT_EBOOK_FONT_SCALE)
  let bestDiff = Number.POSITIVE_INFINITY
  for (let idx = 0; idx < EBOOK_FONT_SCALES.length; idx += 1) {
    const candidate = EBOOK_FONT_SCALES[idx]
    if (candidate === undefined) continue
    const diff = Math.abs(candidate - value)
    if (diff < bestDiff) {
      bestDiff = diff
      bestIdx = idx
    }
  }
  return bestIdx
}

function readStoredScaleIndex(): number {
  const defaultIndex = EBOOK_FONT_SCALES.indexOf(DEFAULT_EBOOK_FONT_SCALE)
  if (typeof window === 'undefined') return defaultIndex
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null || raw.trim() === '') return defaultIndex
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) return defaultIndex
    return nearestScaleIndex(parsed)
  } catch {
    return defaultIndex
  }
}

function persistScale(scale: number): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, String(scale))
  } catch {
    return
  }
}

export function useEbookFontScale(): EbookFontScaleControls {
  const [index, setIndex] = useState<number>(readStoredScaleIndex)

  const scale = EBOOK_FONT_SCALES[index] ?? DEFAULT_EBOOK_FONT_SCALE
  const defaultIndex = EBOOK_FONT_SCALES.indexOf(DEFAULT_EBOOK_FONT_SCALE)

  const updateIndex = useCallback((computeNext: (current: number) => number) => {
    setIndex((current) => {
      const clamped = Math.max(0, Math.min(EBOOK_FONT_SCALES.length - 1, computeNext(current)))
      const nextScale = EBOOK_FONT_SCALES[clamped] ?? DEFAULT_EBOOK_FONT_SCALE
      persistScale(nextScale)
      return clamped
    })
  }, [])

  const onSmaller = useCallback(() => {
    updateIndex((current) => current - 1)
  }, [updateIndex])

  const onLarger = useCallback(() => {
    updateIndex((current) => current + 1)
  }, [updateIndex])

  const onReset = useCallback(() => {
    updateIndex(() => defaultIndex)
  }, [defaultIndex, updateIndex])

  return {
    scale,
    scalePercent: Math.round(scale * 100),
    canSmaller: index > 0,
    canLarger: index < EBOOK_FONT_SCALES.length - 1,
    isDefault: index === defaultIndex,
    onSmaller,
    onLarger,
    onReset,
  }
}
