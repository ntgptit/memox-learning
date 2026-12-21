import { useEffect, useState } from 'react'

export const VISUAL_VIEWPORT_VARIABLE = '--vvh'

export interface VisualViewportOptions {
  target?: HTMLElement | null
}

const consumers = new WeakMap<HTMLElement, number>()

function claim(element: HTMLElement): void {
  consumers.set(element, (consumers.get(element) ?? 0) + 1)
}

function release(element: HTMLElement): void {
  const left = (consumers.get(element) ?? 1) - 1
  if (left > 0) {
    consumers.set(element, left)
    return
  }
  consumers.delete(element)
  element.style.removeProperty(VISUAL_VIEWPORT_VARIABLE)
}

function viewportHeight(): number | null {
  const viewport = typeof window === 'undefined' ? undefined : window.visualViewport
  return viewport === null || viewport === undefined ? null : Math.round(viewport.height)
}

export function useVisualViewportHeight(enabled: boolean, options: VisualViewportOptions = {}): number | null {
  const [height, setHeight] = useState<number | null>(null)
  const target = options.target

  useEffect(() => {
    const viewport = window.visualViewport
    if (!enabled || viewport === null || viewport === undefined) return
    const element = target ?? document.documentElement
    claim(element)
    const update = () => {
      const next = viewportHeight()
      setHeight(next)
      if (next !== null) element.style.setProperty(VISUAL_VIEWPORT_VARIABLE, `${next}px`)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      release(element)
    }
  }, [enabled, target])

  return enabled ? height : null
}
