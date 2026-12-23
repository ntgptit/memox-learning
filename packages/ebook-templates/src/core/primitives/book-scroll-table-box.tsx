import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

/** A first column wider than this share of the box would hide what the learner scrolls to. */
const MAX_HELD_SHARE = 0.4

export function ScrollableTableBox({
  ariaLabel,
  measureKey,
  children,
}: {
  ariaLabel: string
  measureKey?: string
  children: ReactNode
}): ReactNode {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const mountedKeyRef = useRef(measureKey)
  const [cue, setCue] = useState<{ left: boolean; right: boolean }>({ left: false, right: false })
  const [columnTooWide, setColumnTooWide] = useState(false)

  const measure = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const overflow = el.scrollWidth - el.clientWidth
    const left = el.scrollLeft > 2
    const right = overflow > 2 && el.scrollLeft < overflow - 2
    setCue((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
    const held = [...el.querySelectorAll<HTMLElement>('[data-sticky-col="true"]')].map((cell) => cell.offsetWidth)
    setColumnTooWide(Math.max(0, ...held) > el.clientWidth * MAX_HELD_SHARE)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (typeof ResizeObserver === 'undefined') {
      measure()
      return
    }
    const frame = { id: 0 }
    const schedule = (entries: ResizeObserverEntry[]) => {
      if (!entries.some((entry) => entry.contentRect.width > 0)) return
      if (frame.id !== 0) cancelAnimationFrame(frame.id)
      frame.id = requestAnimationFrame(() => {
        frame.id = 0
        measure()
      })
    }
    const ro = new ResizeObserver(schedule)
    ro.observe(el)
    const table = el.querySelector('table')
    if (table) ro.observe(table)
    return () => {
      if (frame.id !== 0) cancelAnimationFrame(frame.id)
      ro.disconnect()
    }
  }, [measure])

  useEffect(() => {
    if (mountedKeyRef.current === measureKey) return
    mountedKeyRef.current = measureKey
    const id = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(id)
  }, [measure, measureKey])

  return (
    <div
      data-scroll-left={cue.left ? 'true' : undefined}
      data-scroll-right={cue.right ? 'true' : undefined}
      className="eb-cue-table-scroll-wrap relative"
    >
      <div
        ref={scrollRef}
        data-first-column={columnTooWide ? 'scrolls' : undefined}
        tabIndex={0}
        role="region"
        aria-label={ariaLabel}
        onScroll={measure}
        className="eb-cue-table-scroll overflow-x-auto rounded-xl border border-border"
      >
        {children}
      </div>
    </div>
  )
}
