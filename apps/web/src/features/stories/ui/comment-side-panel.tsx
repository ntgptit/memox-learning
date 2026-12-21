import { animate } from 'motion'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

import { commentPanelOffset } from '../domain/comment-panel-offset'

export const GLIDE_SECONDS = 0.28
export const FIELD_PART = 'rlay/cpanel/field'
const GLIDE_EASE = 'easeOut'
const FADE_SECONDS = 0.2
const VIEW_GAP = 16

export interface CommentSidePanelProps {
  id: string
  label: string
  anchorId: string | null
  children: ReactNode
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function topBarBottom(column: HTMLElement): number {
  const bar = column.closest('[data-slot="reader"]')?.querySelector('[data-slot="sticky-bar"]')
  return bar === null || bar === undefined ? 0 : bar.getBoundingClientRect().bottom
}

function fieldOffset(panel: HTMLElement): number {
  const field = panel.querySelector(`[data-part="${FIELD_PART}"]`)
  return field === null ? 0 : field.getBoundingClientRect().top - panel.getBoundingClientRect().top
}

function anchorTopOf(anchorId: string | null, panel: HTMLElement, columnTop: number, viewTop: number): number {
  const anchor = anchorId === null ? null : document.getElementById(anchorId)
  if (anchor === null) return viewTop + VIEW_GAP
  return anchor.getBoundingClientRect().top - columnTop - fieldOffset(panel)
}

function placePanel(column: HTMLElement, panel: HTMLElement, anchorId: string | null, glide: boolean) {
  const columnTop = column.getBoundingClientRect().top
  const viewTop = topBarBottom(column) - columnTop
  const top = commentPanelOffset({
    anchorTop: anchorTopOf(anchorId, panel, columnTop, viewTop),
    panelHeight: panel.offsetHeight,
    columnHeight: column.offsetHeight,
    viewTop,
    viewBottom: window.innerHeight - columnTop,
  })
  const duration = glide && !prefersReducedMotion() ? GLIDE_SECONDS : 0
  animate(panel, { y: top }, { duration, ease: GLIDE_EASE })
}

export function CommentSidePanel({ id, label, anchorId, children }: CommentSidePanelProps) {
  const columnRef = useRef<HTMLElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const placed = useRef(false)

  useLayoutEffect(() => {
    const column = columnRef.current
    const panel = panelRef.current
    if (column === null || panel === null) return
    if (!placed.current && !prefersReducedMotion()) animate(panel, { opacity: [0, 1] }, { duration: FADE_SECONDS, ease: GLIDE_EASE })
    placePanel(column, panel, anchorId, placed.current)
    placed.current = true
    const observer = new ResizeObserver(() => placePanel(column, panel, anchorId, true))
    observer.observe(panel)
    observer.observe(column)
    return () => observer.disconnect()
  }, [anchorId])

  return (
    <aside ref={columnRef} id={id} data-part="rlay/cpanel" aria-label={label} className="relative ml-4 min-w-0 flex-1">
      <div
        ref={panelRef}
        data-part="rlay/cpanel/in"
        className="absolute inset-x-0 top-0 flex max-h-below-reader-bar flex-col overflow-y-auto rounded-3xl border border-border bg-surface-raised p-5 shadow-popover-elevated"
      >
        {children}
      </div>
    </aside>
  )
}
