import { useLayoutEffect, type RefObject } from 'react'

export function fitsOneRow(widths: readonly number[], gap: number, available: number): boolean {
  if (widths.length === 0) return true
  const total = widths.reduce((sum, width) => sum + width, 0) + gap * (widths.length - 1)
  return total <= available + 0.5
}

function naturalWidths(element: HTMLElement): number[] {
  const shown = [...element.children].filter((child): child is HTMLElement => child instanceof HTMLElement && getComputedStyle(child).display !== 'none')
  if (shown.length === 0) return []
  const saved = shown.map((child) => ({ width: child.style.width, flexShrink: child.style.flexShrink }))
  for (const child of shown) {
    child.style.width = 'max-content'
    child.style.flexShrink = '0'
  }
  const widths = shown.map((child) => child.getBoundingClientRect().width)
  for (let i = 0; i < shown.length; i += 1) {
    shown[i]!.style.width = saved[i]!.width
    shown[i]!.style.flexShrink = saved[i]!.flexShrink
  }
  return widths
}

export function useActionGroupLayout(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = ref.current
    if (element === null) return
    const measure = () => {
      const wasStacked = element.dataset.stacked !== undefined
      if (wasStacked) delete element.dataset.stacked
      const gap = Number.parseFloat(getComputedStyle(element).columnGap) || 0
      const stacked = !fitsOneRow(naturalWidths(element), gap, element.clientWidth)
      if (stacked) element.dataset.stacked = ''
    }
    measure()
    const state = { active: true, frame: 0 }
    const later = () => {
      cancelAnimationFrame(state.frame)
      state.frame = requestAnimationFrame(() => {
        if (state.active) measure()
      })
    }
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(later)
    const watch = () => {
      resize?.disconnect()
      resize?.observe(element)
      if (element.parentElement !== null) resize?.observe(element.parentElement)
      for (const child of element.children) resize?.observe(child)
    }
    watch()
    const children = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(() => {
      watch()
      later()
    })
    children?.observe(element, { childList: true, subtree: true, characterData: true })
    const fonts = document.fonts as FontFaceSet | undefined
    void fonts?.ready?.then(later)
    fonts?.addEventListener?.('loadingdone', later)
    return () => {
      state.active = false
      cancelAnimationFrame(state.frame)
      resize?.disconnect()
      children?.disconnect()
      fonts?.removeEventListener?.('loadingdone', later)
    }
  }, [ref])
}
