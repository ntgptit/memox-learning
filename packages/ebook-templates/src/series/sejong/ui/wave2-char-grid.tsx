import type { CSSProperties, ReactNode } from 'react'

import { stripInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import type { FillItemRenderProps } from '../../../core/strategies/contracts.ts'
import type { FoundFillItemMeta } from './block-lookup.tsx'
import { SejongPrintedFlagSvg } from './icons.tsx'

const SINGLE_LINE_SIZE_SPAN: Readonly<Record<string, number>> = {
  xs: 2,
  s: 3,
  m: 4,
  l: 6,
}

const MULTI_LINE_SIZE_SPAN: Readonly<Record<string, number>> = {
  xs: 1,
  s: 2,
  m: 3,
  l: 5,
}

interface CharGridToken {
  readonly kind: 'cell' | 'space' | 'punct'
  readonly ch: string
  readonly col: number
}

interface BlankSlot {
  readonly col: number
  readonly span: number
}

function buildTokens(text: string, startCol: number): { readonly tokens: readonly CharGridToken[]; readonly nextCol: number } {
  const tokens: CharGridToken[] = []
  let col = startCol
  for (const ch of stripInlineEmphasis(text)) {
    if (ch === ' ') {
      tokens.push({ kind: 'space', ch, col })
      col += 1
    } else if (/[.?!,]/.test(ch)) {
      tokens.push({ kind: 'punct', ch, col })
    } else {
      tokens.push({ kind: 'cell', ch, col })
      col += 1
    }
  }
  return { tokens, nextCol: col }
}

function renderGridSvg(tokens: readonly CharGridToken[], blanks: readonly BlankSlot[], totalCols: number, pitch: number, height: number): ReactNode {
  const boxed = new Set<number>()
  for (const t of tokens) if (t.kind === 'cell') boxed.add(t.col)
  for (const b of blanks) {
    for (let i = 0; i < b.span; i += 1) boxed.add(b.col + i)
  }
  const cols = [...boxed].sort((a, b) => a - b)
  const corner = 0.34
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${(totalCols * pitch).toFixed(2)} ${String(height)}`}
      preserveAspectRatio="none"
      className="sj-cg-grid-svg pointer-events-none hidden sm:block"
      fill="none"
    >
      {cols.map((c) => {
        const x0 = c * pitch
        const x1 = (c + 1) * pitch
        const drawRight = !boxed.has(c + 1)
        return (
          <g key={c} stroke="currentColor" strokeWidth="0.23">
            <g strokeDasharray="0.678 0.449">
              <line vectorEffect="non-scaling-stroke" x1={x0 + 0.8} y1={0} x2={x1 - 0.5} y2={0} />
              <line vectorEffect="non-scaling-stroke" x1={x0 + 0.8} y1={height} x2={x1 - 0.5} y2={height} />
              <line vectorEffect="non-scaling-stroke" x1={x0} y1={0.6} x2={x0} y2={height - 0.7} />
              {drawRight ? <line vectorEffect="non-scaling-stroke" x1={x1} y1={0.6} x2={x1} y2={height - 0.7} /> : null}
            </g>
            <line vectorEffect="non-scaling-stroke" x1={x0} y1={0} x2={x0 + corner} y2={0} />
            <line vectorEffect="non-scaling-stroke" x1={x1 - corner} y1={0} x2={x1} y2={0} />
            <line vectorEffect="non-scaling-stroke" x1={x0} y1={height} x2={x0 + corner} y2={height} />
            <line vectorEffect="non-scaling-stroke" x1={x1 - corner} y1={height} x2={x1} y2={height} />
            <line vectorEffect="non-scaling-stroke" x1={x0} y1={0} x2={x0} y2={corner} />
            <line vectorEffect="non-scaling-stroke" x1={x0} y1={height - corner} x2={x0} y2={height} />
            {drawRight ? <line vectorEffect="non-scaling-stroke" x1={x1} y1={0} x2={x1} y2={corner} /> : null}
            {drawRight ? <line vectorEffect="non-scaling-stroke" x1={x1} y1={height - corner} x2={x1} y2={height} /> : null}
          </g>
        )
      })}
    </svg>
  )
}

function renderTokens(tokens: readonly CharGridToken[], prefix: string): ReactNode {
  const groups: Array<{ readonly kind: 'word'; readonly tokens: CharGridToken[] } | { readonly kind: 'space'; readonly token: CharGridToken }> = []
  for (const tok of tokens) {
    if (tok.kind === 'space') {
      groups.push({ kind: 'space', token: tok })
      continue
    }
    const last = groups.at(-1)
    if (last?.kind === 'word') last.tokens.push(tok)
    else groups.push({ kind: 'word', tokens: [tok] })
  }
  return groups.map((group, gIdx) => {
    if (group.kind === 'space') {
      return <span key={`${prefix}-s-${gIdx}`} aria-hidden="true" className="sj-cg-space" style={{ '--sj-cg-col': String(group.token.col) } as CSSProperties} />
    }
    return (
      <span key={`${prefix}-w-${gIdx}`} aria-hidden="true" className="sj-cg-word inline-flex flex-nowrap items-center">
        {group.tokens.map((tok, idx) => {
          const style = { '--sj-cg-col': String(tok.col) } as CSSProperties
          if (tok.kind === 'punct') return <span key={`${prefix}-${gIdx}-${idx}`} className="sj-cg-punct" style={style}>{tok.ch}</span>
          return <span key={`${prefix}-${gIdx}-${idx}`} className="sj-cg-cell" style={style}>{tok.ch}</span>
        })}
      </span>
    )
  })
}

export function renderNumberBoxesItem(props: FillItemRenderProps, meta: FoundFillItemMeta | null): ReactNode {
  const { itemId, hideNumber, number, prompt, itemMedia, openSamples, renderInlineFlowBody } = props
  const segs = meta?.segments ?? []
  const blankSeg = segs.find((s) => s.kind === 'blank' && s.given !== true)
  const span = (blankSeg?.kind === 'blank' && blankSeg.size ? MULTI_LINE_SIZE_SPAN[blankSeg.size] : undefined) ?? 1
  const boxesStyle = { '--sj-nb-span': String(span) } as CSSProperties
  return (
    <div data-sj-item={itemId} data-sj-number-box-item="true" data-sj-nb-span={String(span)} className="sj-nb-item flex flex-col">
      <div data-numbered-row={!hideNumber ? '' : undefined} className="sj-nb-row flex items-center">
        {!hideNumber ? number : null}
        {itemMedia ? <div data-sj-picture="" className="sj-nb-tile shrink-0">{itemMedia}</div> : null}
        {prompt ? <div className={itemMedia ? 'sr-only' : 'sj-nb-prompt'}>{prompt}</div> : null}
        <div className="sj-nb-boxes relative inline-flex items-center" style={boxesStyle}>
          <div aria-hidden="true" className="sj-nb-cells pointer-events-none flex items-center">
            {Array.from({ length: span }, (_, idx) => (
              <span key={idx} className="sj-nb-cell" />
            ))}
          </div>
          <div className="sj-nb-input-overlay">{renderInlineFlowBody({ mediaPlacement: 'external' })}</div>
        </div>
      </div>
      {openSamples}
    </div>
  )
}

export function renderMultiBlankSegmentsItem(props: FillItemRenderProps, meta: FoundFillItemMeta | null): ReactNode | null {
  const { itemId, hideNumber, number, prompt, itemMedia, openSamples, renderInlineFlowBody } = props
  const segs = meta?.segments
  if (!segs) return null
  const allTokens: CharGridToken[] = []
  const blanks: BlankSlot[] = []
  let col = 0
  for (const seg of segs) {
    if (seg.kind === 'text') {
      const built = buildTokens(seg.text, col)
      allTokens.push(...built.tokens)
      col = built.nextCol
    } else if (seg.kind === 'blank' && seg.given !== true) {
      const span = (seg.size ? SINGLE_LINE_SIZE_SPAN[seg.size] : undefined) ?? 2
      blanks.push({ col, span })
      col += span
    }
  }
  if (blanks.length < 2) return null
  const multiStyle: Record<string, string> = {}
  blanks.forEach((b, i) => {
    multiStyle[`--sj-b${String(i)}-col`] = String(b.col)
    multiStyle[`--sj-b${String(i)}-span`] = String(b.span)
  })
  const customFlag = meta.flagCode ? <SejongPrintedFlagSvg code={meta.flagCode} /> : null
  return (
    <div data-sj-item={itemId} data-sj-char-grid-item={itemId} data-sj-cg-multi="true" data-sj-cg-has-prompt={prompt ? 'true' : undefined} className="sj-cg-item sj-cg-multi flex flex-col">
      <div data-numbered-row={!hideNumber ? '' : undefined} className="sj-cg-question flex items-baseline">
        {number}
        <div className="min-w-0 flex-1">{prompt}</div>
      </div>
      <div className="sj-cg-row flex flex-nowrap items-start">
        {customFlag ? <span data-sj-picture="" className="sj-cg-flag shrink-0">{customFlag}</span> : itemMedia ? <span data-sj-picture="" className="sj-cg-flag shrink-0">{itemMedia}</span> : null}
        <div data-sj-cg-multi-blank="true" className="sj-cg-grid sj-cg-grid-multi-blank" style={{ '--sj-cg-cols': String(col) } as CSSProperties}>
          {renderGridSvg(allTokens, blanks, col, 20.213, 25.9)}
          {renderTokens(allTokens, `${itemId}-mb`)}
          <span className="sj-cg-core sj-cg-core-multi" style={multiStyle as CSSProperties}>
            {renderInlineFlowBody({ mediaPlacement: 'external' })}
          </span>
        </div>
      </div>
      {openSamples}
    </div>
  )
}

export function renderGridChatItem(props: FillItemRenderProps, meta: FoundFillItemMeta | null): ReactNode {
  const { itemId, number, itemMedia, openSamples, renderInlineFlowBody, renderInlineFlowLineRange } = props
  const lines = meta?.lines
  const hasLines = Boolean(lines && lines.length > 0)
  return (
    <div
      data-sj-item={itemId}
      data-sj-grid-chat-item={itemId}
      data-sj-grid-chat-map={hasLines ? 'multi' : 'single'}
      className="sj-gl-item sj-grid-chat-item flex flex-col"
    >
      {number ? <span className="sr-only">{number}</span> : null}
      <div className="sj-gl-row sj-grid-chat-row flex items-start">
        {itemMedia ? <div data-sj-picture="" className="sj-grid-chat-avatar shrink-0">{itemMedia}</div> : null}
        <div data-sj-lines="" className="sj-gl-lines sj-grid-chat-lines flex min-w-0 flex-1 flex-col">
          {hasLines
            ? lines!.map((line, idx) => (
                <div key={line.lineId} className="sj-gl-line">{renderInlineFlowLineRange(idx, idx + 1, { mediaPlacement: 'external' })}</div>
              ))
            : <div className="sj-gl-line">{renderInlineFlowBody({ mediaPlacement: 'external' })}</div>}
        </div>
      </div>
      {openSamples}
    </div>
  )
}
