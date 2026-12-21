import { useLayoutEffect, type RefObject } from 'react'

export function fitsOneRow(widths: readonly number[], gap: number, available: number): boolean {
  if (widths.length === 0) return true
  const total = widths.reduce((sum, width) => sum + width, 0) + gap * (widths.length - 1)
  return total <= available + 0.5
}

function naturalWidths(element: HTMLElement): number[] {
  const shown = [...element.children].filter((child): child is HTMLElement => child instanceof HTMLElement && getComputedStyle(child).display !== 'none')
  return shown.map((child) => {
    const { width, flexShrink } = child.style
    child.style.width = 'max-content'
    child.style.flexShrink = '0'
    const natural = child.getBoundingClientRect().width
    child.style.width = width
    child.style.flexShrink = flexShrink
    return natural
  })
}

export function useActionGroupLayout(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = ref.current
    if (element === null) return
    const measure = () => {
      delete element.dataset.stacked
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
