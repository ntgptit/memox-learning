import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'

export interface MatchLink {
  readonly key: string
  readonly from: string
  readonly to: string
  readonly kind: 'given' | 'chosen' | 'correct' | 'incorrect' | 'answer'
}

export interface DrawnLine extends MatchLink {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

/** Where the dots stand on the screen decides where the lines between them run. */
export function useDrawnLines(links: readonly MatchLink[]): {
  board: RefObject<HTMLDivElement | null>
  dot: (key: string) => (element: HTMLSpanElement | null) => void
  lines: readonly DrawnLine[]
} {
  const board = useRef<HTMLDivElement | null>(null)
  const dots = useRef(new Map<string, HTMLSpanElement>())
  const [lines, setLines] = useState<readonly DrawnLine[]>([])
  /** The caller makes a new list on every draw; only what is in it may start a new measurement. */
  const signature = JSON.stringify(links)

  const measure = useCallback(() => {
    const root = board.current?.getBoundingClientRect()
    if (!root || root.width === 0) return
    const middle = (key: string) => {
      const rect = dots.current.get(key)?.getBoundingClientRect()
      return rect ? { x: rect.left + rect.width / 2 - root.left, y: rect.top + rect.height / 2 - root.top } : null
    }
    setLines(
      (JSON.parse(signature) as MatchLink[]).flatMap((link) => {
        const start = middle(link.from)
        const end = middle(link.to)
        return start && end ? [{ ...link, x1: start.x, y1: start.y, x2: end.x, y2: end.y }] : []
      }),
    )
  }, [signature])

  useLayoutEffect(() => {
    measure()
    const root = board.current
    if (!root || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => observer.disconnect()
  }, [measure])

  return {
    board,
    lines,
    dot: (key) => (element) => {
      if (element) dots.current.set(key, element)
      else dots.current.delete(key)
    },
  }
}
