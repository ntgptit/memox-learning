import { useLayoutEffect, type RefObject } from 'react'

import { fitTextSize, scaledFitBounds } from '@/shared/lib/fit-text'
import { DESKTOP_QUERY } from '@/shared/hooks/use-form-factor'

export interface FitTextRange {
  phone: { max: number; min: number }
  desktop: { max: number; min: number }
}

const rootPx = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
const isDesktop = () => typeof window.matchMedia === 'function' && window.matchMedia(DESKTOP_QUERY).matches

export function useFitText(ref: RefObject<HTMLElement | null>, range: FitTextRange, offsetPx: number, text: string) {
  const { max: phoneMax, min: phoneMin } = range.phone
  const { max: desktopMax, min: desktopMin } = range.desktop
  useLayoutEffect(() => {
    const element = ref.current
    if (element === null) return
    const fit = () => {
      const bounds = isDesktop() ? { max: desktopMax, min: desktopMin } : { max: phoneMax, min: phoneMin }
      const root = rootPx()
      const result = fitTextSize({
        ...scaledFitBounds({ max: bounds.max * root, min: bounds.min * root }, offsetPx),
        fits: (size) => {
          element.style.whiteSpace = 'nowrap'
          element.style.fontSize = `${size}px`
          return element.scrollWidth <= element.clientWidth + 0.5
        },
      })
      element.style.fontSize = `${result.size}px`
      element.style.whiteSpace = result.wraps ? 'normal' : 'nowrap'
      element.dataset.fitWraps = String(result.wraps)
    }
    fit()
    const state = { active: true, width: element.clientWidth, frame: 0 }
    const fonts = document.fonts as FontFaceSet | undefined
    const refit = () => {
      if (state.active) fit()
    }
    void fonts?.ready?.then(refit)
    fonts?.addEventListener?.('loadingdone', refit)
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
      if (element.clientWidth === state.width) return
      state.width = element.clientWidth
      cancelAnimationFrame(state.frame)
      state.frame = requestAnimationFrame(refit)
    })
    observer?.observe(element)
    return () => {
      state.active = false
      cancelAnimationFrame(state.frame)
      fonts?.removeEventListener?.('loadingdone', refit)
      observer?.disconnect()
    }
  }, [ref, phoneMax, phoneMin, desktopMax, desktopMin, offsetPx, text])
}
