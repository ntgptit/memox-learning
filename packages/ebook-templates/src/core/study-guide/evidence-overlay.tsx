import { useEffect, useState, type ReactNode, type RefObject } from 'react'

import type { EbookEvidenceLink } from '../schema/index.ts'
import { useStudyGuide } from './context.tsx'

interface Point {
  x: number
  y: number
}

interface RectBox {
  left: number
  right: number
  top: number
  bottom: number
  cx: number
  cy: number
}

interface MeasuredLink {
  link: EbookEvidenceLink
  path: string
  startDot: Point
  arrowHead: string
  bracePath?: string
  labelPoint?: Point
  fallbackSummary?: string
}

function relativeRect(el: Element, container: DOMRect): RectBox | null {
  const rect = el.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return null
  const left = rect.left - container.left
  const right = rect.right - container.left
  const top = rect.top - container.top
  const bottom = rect.bottom - container.top
  return { left, right, top, bottom, cx: (left + right) / 2, cy: (top + bottom) / 2 }
}

function chevronPath(tip: Point, fromCtrl: Point): string {
  const angle = Math.atan2(tip.y - fromCtrl.y, tip.x - fromCtrl.x)
  const len = 6
  const spread = 0.56
  const x1 = tip.x - len * Math.cos(angle - spread)
  const y1 = tip.y - len * Math.sin(angle - spread)
  const x2 = tip.x - len * Math.cos(angle + spread)
  const y2 = tip.y - len * Math.sin(angle + spread)
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${tip.x.toFixed(1)} ${tip.y.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`
}

function buildBrace(boxes: readonly RectBox[], side: 'left' | 'right'): { path: string; anchor: Point } {
  const minY = Math.min(...boxes.map((box) => box.top))
  const maxY = Math.max(...boxes.map((box) => box.bottom))
  const midY = (minY + maxY) / 2
  const edgeX = side === 'left' ? Math.min(...boxes.map((box) => box.left)) - 4 : Math.max(...boxes.map((box) => box.right)) + 4
  const dir = side === 'left' ? -1 : 1
  const outX = edgeX + dir * 7
  const path = [
    `M ${edgeX.toFixed(1)} ${minY.toFixed(1)}`,
    `Q ${outX.toFixed(1)} ${minY.toFixed(1)} ${outX.toFixed(1)} ${midY.toFixed(1)}`,
    `Q ${outX.toFixed(1)} ${maxY.toFixed(1)} ${edgeX.toFixed(1)} ${maxY.toFixed(1)}`,
  ].join(' ')
  return { path, anchor: { x: outX + dir * 2, y: midY } }
}

function findAnchorElement(container: HTMLElement, anchorId: string): Element | null {
  const escaped = anchorId.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  return container.querySelector(`[data-evidence-anchor="${escaped}"]`)
}

function ancestorTableBox(el: Element, containerRect: DOMRect): RectBox | null {
  const table = el.closest('table')
  if (table === null) return null
  return relativeRect(table, containerRect)
}

function computeMeasuredLinks(container: HTMLElement, links: readonly EbookEvidenceLink[]): MeasuredLink[] {
  const containerRect = container.getBoundingClientRect()
  if (containerRect.width === 0 || containerRect.height === 0) return []

  const rawEntries = links
    .map((link) => {
      const fromEl = findAnchorElement(container, link.fromAnchor)
      if (fromEl === null) return null
      const fromBox = relativeRect(fromEl, containerRect)
      if (fromBox === null) return null
      const toBoxes: RectBox[] = []
      const toTables: Array<RectBox | null> = []
      const toTexts: string[] = []
      for (const targetId of link.toAnchors) {
        const el = findAnchorElement(container, targetId)
        if (el === null) return null
        const box = relativeRect(el, containerRect)
        if (box === null) return null
        toBoxes.push(box)
        toTables.push(ancestorTableBox(el, containerRect))
        const txt = el.textContent?.trim()
        if (txt) toTexts.push(txt)
      }
      if (toBoxes.length === 0) return null
      const targetMidY = (Math.min(...toBoxes.map((b) => b.top)) + Math.max(...toBoxes.map((b) => b.bottom))) / 2
      const fallbackSummary = toTexts.length > 0 ? toTexts.join(' · ').slice(0, 60) : undefined
      return { link, fromBox, toBoxes, toTable: toTables[0] ?? null, fallbackSummary, span: Math.abs(fromBox.cy - targetMidY) }
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)

  const leftSorted = [...rawEntries].filter((e) => (e.link.side ?? 'left') === 'left').sort((a, b) => a.span - b.span)
  const rightSorted = [...rawEntries].filter((e) => e.link.side === 'right').sort((a, b) => a.span - b.span)
  const topSorted = [...rawEntries].filter((e) => e.link.side === 'top').sort((a, b) => a.span - b.span)

  const laneOf = new Map<string, number>()
  leftSorted.forEach((entry, idx) => laneOf.set(entry.link.linkId, idx))
  rightSorted.forEach((entry, idx) => laneOf.set(entry.link.linkId, idx))
  topSorted.forEach((entry, idx) => laneOf.set(entry.link.linkId, idx))

  const measured = rawEntries.map(({ link, fromBox, toBoxes, toTable, fallbackSummary }) => {
    const lane = laneOf.get(link.linkId) ?? 0
    const hasGroup = toBoxes.length > 1

    if (link.side === 'right') {
      const start: Point = { x: fromBox.right + 4, y: fromBox.cy }
      const brace = hasGroup ? buildBrace(toBoxes, 'right') : null
      const target: Point = brace ? brace.anchor : { x: toBoxes[0]!.right + 5, y: toBoxes[0]!.cy }
      const bowX = Math.max(start.x, target.x) + 28 + lane * 14
      const c1: Point = { x: bowX, y: start.y - 12 }
      const c2: Point = { x: bowX, y: target.y + 8 }
      const path = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${target.x.toFixed(1)} ${target.y.toFixed(1)}`
      return {
        link,
        path,
        startDot: start,
        arrowHead: chevronPath(target, c2),
        bracePath: brace?.path,
        labelPoint: link.label ? { x: target.x + 16, y: target.y + 15 } : undefined,
        fallbackSummary,
      }
    }

    if (link.side === 'top') {
      const toBox = toBoxes[0]!
      const start: Point = { x: fromBox.cx, y: fromBox.top - 3 }
      const blockedByLowerTableRows = toTable !== null && toTable.bottom - toBox.bottom > 24
      if (blockedByLowerTableRows) {
        const corridorX = Math.min(toTable.right + 14 + lane * 14, containerRect.width - 8)
        const target: Point = { x: toBox.right + 6, y: toBox.cy }
        const gapY = Math.min(start.y - 10, toTable.bottom + 8 + lane * 6)
        const path = [
          `M ${start.x.toFixed(1)} ${start.y.toFixed(1)}`,
          `C ${start.x.toFixed(1)} ${gapY.toFixed(1)}, ${corridorX.toFixed(1)} ${gapY.toFixed(1)}, ${corridorX.toFixed(1)} ${target.y.toFixed(1)}`,
          `L ${target.x.toFixed(1)} ${target.y.toFixed(1)}`,
        ].join(' ')
        return {
          link,
          path,
          startDot: start,
          arrowHead: chevronPath(target, { x: corridorX, y: target.y }),
          labelPoint: link.label ? { x: corridorX - 12, y: (gapY + target.y) / 2 } : undefined,
          fallbackSummary,
        }
      }
      const target: Point = { x: toBox.cx, y: toBox.bottom + 4 }
      const midY = (start.y + target.y) / 2
      const bowOffset = (lane % 2 === 0 ? -1 : 1) * (10 + Math.floor(lane / 2) * 8)
      const c1: Point = { x: start.x + bowOffset, y: midY + 10 }
      const c2: Point = { x: target.x + bowOffset, y: midY - 10 }
      const path = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${target.x.toFixed(1)} ${target.y.toFixed(1)}`
      return {
        link,
        path,
        startDot: start,
        arrowHead: chevronPath(target, c2),
        labelPoint: link.label ? { x: (start.x + target.x) / 2 + bowOffset, y: midY } : undefined,
        fallbackSummary,
      }
    }

    const start: Point = { x: fromBox.left - 3, y: fromBox.cy }
    const brace = hasGroup ? buildBrace(toBoxes, 'left') : null
    const target: Point = brace ? brace.anchor : { x: toBoxes[0]!.left - 5, y: toBoxes[0]!.cy }
    const minX = Math.min(start.x, target.x)
    const bowX = minX - (18 + lane * 14)
    const c1: Point = { x: bowX, y: start.y - 6 }
    const c2: Point = { x: bowX, y: target.y + 6 }
    const path = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${target.x.toFixed(1)} ${target.y.toFixed(1)}`
    const t = Math.min(0.74, 0.34 + lane * 0.19)
    const omt = 1 - t
    const labelX = omt * omt * omt * start.x + 3 * omt * omt * t * c1.x + 3 * omt * t * t * c2.x + t * t * t * target.x - 14
    const labelY = omt * omt * omt * start.y + 3 * omt * omt * t * c1.y + 3 * omt * t * t * c2.y + t * t * t * target.y + 3
    return {
      link,
      path,
      startDot: start,
      arrowHead: chevronPath(target, c2),
      bracePath: brace?.path,
      labelPoint: link.label ? { x: labelX, y: labelY } : undefined,
      fallbackSummary,
    }
  })

  for (const side of ['left', 'right'] as const) {
    const sideLabels = measured
      .filter((item) => (item.link.side ?? 'left') === side && item.labelPoint !== undefined)
      .sort((a, b) => a.labelPoint!.y - b.labelPoint!.y)
    for (let idx = 1; idx < sideLabels.length; idx += 1) {
      const prev = sideLabels[idx - 1]!.labelPoint!
      const curr = sideLabels[idx]!.labelPoint!
      if (curr.y - prev.y < 22) {
        curr.y = prev.y + 22
      }
    }
  }

  return measured
}

function isOptionAnchor(anchorRef: string): boolean {
  return anchorRef.startsWith('option:') || anchorRef.startsWith('option-end:')
}

export function EvidenceOverlay({
  containerRef,
}: {
  containerRef: RefObject<HTMLDivElement | null>
}): ReactNode {
  const { visible, evidenceLinks, activeAnchorId } = useStudyGuide()
  const [measured, setMeasured] = useState<MeasuredLink[]>([])

  useEffect(() => {
    if (!visible || evidenceLinks.length === 0) return
    const container = containerRef.current
    if (container === null) return

    const state = { frameId: 0, disposed: false }
    const scheduleMeasure = () => {
      if (state.disposed) return
      if (state.frameId !== 0) cancelAnimationFrame(state.frameId)
      state.frameId = requestAnimationFrame(() => {
        state.frameId = 0
        if (state.disposed) return
        setMeasured(computeMeasuredLinks(container, evidenceLinks))
      })
    }

    scheduleMeasure()

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => scheduleMeasure())
        : null
    resizeObserver?.observe(container)

    const mutationObserver =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver((records) => {
            const hasExternalChange = records.some((record) => {
              const target = record.target
              const el = target instanceof Element ? target : target.parentElement
              return el?.closest('[data-evidence-overlay], [data-evidence-mobile-chips]') === null
            })
            if (hasExternalChange) scheduleMeasure()
          })
        : null
    mutationObserver?.observe(container, { childList: true, subtree: true, characterData: true })

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => scheduleMeasure())
    }

    return () => {
      state.disposed = true
      if (state.frameId !== 0) cancelAnimationFrame(state.frameId)
      resizeObserver?.disconnect()
      mutationObserver?.disconnect()
    }
  }, [containerRef, evidenceLinks, visible])

  if (!visible || evidenceLinks.length === 0) return null

  const fallbackSummaryById = new Map(
    measured.map((entry) => [entry.link.linkId, entry.fallbackSummary]),
  )
  const nonOptionChips = evidenceLinks
    .filter((link) => !isOptionAnchor(link.fromAnchor))
    .map((link) => ({
      link,
      summary: link.targetSummary ?? fallbackSummaryById.get(link.linkId),
    }))
    .filter((entry) => entry.summary !== undefined || entry.link.label !== undefined)

  return (
    <>
      {measured.length > 0 ? (
        <svg
          aria-hidden="true"
          data-evidence-overlay=""
          className="pointer-events-none absolute inset-0 z-10 hidden size-full overflow-visible sm:block"
        >
          {measured.map(({ link, path, startDot, arrowHead, bracePath, labelPoint }) => {
            const isActive =
              activeAnchorId === null ||
              activeAnchorId === link.fromAnchor ||
              (link.fromAnchor.startsWith('option-end:') && activeAnchorId === `option:${link.fromAnchor.slice('option-end:'.length)}`) ||
              link.toAnchors.includes(activeAnchorId)
            const isFocused = activeAnchorId !== null && isActive
            const strokeColor =
              link.tone === 'writing'
                ? 'var(--eb-evidence-arrow-write, #615b78)'
                : link.verdict === 'correct'
                  ? 'var(--eb-evidence-arrow-correct, #a83947)'
                  : 'var(--eb-evidence-arrow, #8c6676)'

            return (
              <g
                key={link.linkId}
                data-evidence-link={link.linkId}
                data-evidence-side={link.side ?? 'left'}
                style={{
                  color: strokeColor,
                  opacity: isActive ? 1 : 0.25,
                  transition: 'opacity 140ms ease',
                }}
              >
                {bracePath ? (
                  <path d={bracePath} fill="none" stroke="currentColor" strokeWidth={isFocused ? 1.5 : 1.1} strokeLinecap="round" />
                ) : null}
                <path d={path} fill="none" stroke="currentColor" strokeWidth={isFocused ? 1.65 : 1.1} strokeLinecap="round" />
                <circle cx={startDot.x} cy={startDot.y} r={isFocused ? 2.2 : 1.75} fill="currentColor" />
                <path d={arrowHead} fill="none" stroke="currentColor" strokeWidth={isFocused ? 1.6 : 1.2} strokeLinecap="round" strokeLinejoin="round" />
                {link.label && labelPoint ? (
                  <text
                    x={labelPoint.x}
                    y={labelPoint.y}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={link.verdict === 'correct' ? '700' : '600'}
                    fill="currentColor"
                    style={{
                      paintOrder: 'stroke',
                      stroke: 'var(--eb-paper, #ffffff)',
                      strokeWidth: 3.5,
                      strokeLinejoin: 'round',
                    }}
                  >
                    {link.label}
                  </text>
                ) : null}
              </g>
            )
          })}
        </svg>
      ) : null}
      {nonOptionChips.length > 0 ? (
        <div data-evidence-mobile-chips="page" className="mt-1 flex flex-wrap gap-1.5 sm:hidden">
          {nonOptionChips.map(({ link, summary }) => (
            <span
              key={link.linkId}
              data-evidence-verdict={link.verdict}
              className="eb-ev-chip inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs leading-4"
            >
              <span aria-hidden="true">↗</span>
              {summary ? <span className="truncate">{summary}</span> : null}
              {link.label ? <span className="font-bold">{link.label}</span> : null}
            </span>
          ))}
        </div>
      ) : null}
    </>
  )
}

export function EvidenceMobileChips({ itemId, optionId }: { itemId: string; optionId: string }): ReactNode {
  const { visible, linksForOption } = useStudyGuide()
  if (!visible) return null
  const links = linksForOption(itemId, optionId).filter((link) => link.targetSummary !== undefined || link.label !== undefined)
  if (links.length === 0) return null

  return (
    <span data-evidence-mobile-chips="" className="inline-flex max-w-full flex-wrap items-center gap-1 sm:hidden">
      {links.map((link) => (
        <span
          key={link.linkId}
          data-evidence-verdict={link.verdict}
          className="eb-ev-chip inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-4"
        >
          <span aria-hidden="true">→</span>
          {link.targetSummary ? <span className="truncate">{link.targetSummary}</span> : null}
          {link.label ? <span className="font-bold">{link.label}</span> : null}
        </span>
      ))}
    </span>
  )
}
