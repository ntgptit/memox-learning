import type { CSSProperties, ReactNode } from 'react'

import { stripInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import type { ExerciseFillSegment } from '../../../core/schema/index.ts'
import type { FillItemRenderProps } from '../../../core/strategies/contracts.ts'
import type { FoundFillItemMeta } from './block-lookup.tsx'
import { SejongPrintedFlagSvg } from './icons.tsx'
import { renderGridChatItem, renderMultiBlankSegmentsItem, renderNumberBoxesItem } from './wave2-char-grid.tsx'

interface CharGridToken {
  readonly kind: 'cell' | 'space' | 'punct'
  readonly ch: string
  readonly col: number
}

interface BlankSlot {
  readonly col: number
  readonly span: number
}

function buildCharGridTokens(text: string, startCol: number): { readonly tokens: readonly CharGridToken[]; readonly nextCol: number } {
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

function renderCharGridSvg(
  tokens: readonly CharGridToken[],
  blanks: readonly BlankSlot[],
  totalCols: number,
  pitch: number,
  height: number,
  scalable: boolean,
): ReactNode {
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
      preserveAspectRatio={scalable ? 'none' : undefined}
      className="sj-cg-grid-svg pointer-events-none hidden sm:block"
      fill="none"
    >
      {cols.map((c) => {
        const x0 = c * pitch
        const x1 = (c + 1) * pitch
        const drawRight = !boxed.has(c + 1)
        const ve = scalable ? 'non-scaling-stroke' : undefined
        return (
          <g key={c} stroke="currentColor" strokeWidth="0.23">
            <g strokeDasharray="0.678 0.449">
              <line vectorEffect={ve} x1={x0 + 0.8} y1={0} x2={x1 - 0.5} y2={0} />
              <line vectorEffect={ve} x1={x0 + 0.8} y1={height} x2={x1 - 0.5} y2={height} />
              <line vectorEffect={ve} x1={x0} y1={0.6} x2={x0} y2={height - 0.7} />
              {drawRight ? <line vectorEffect={ve} x1={x1} y1={0.6} x2={x1} y2={height - 0.7} /> : null}
            </g>
            <line vectorEffect={ve} x1={x0} y1={0} x2={x0 + corner} y2={0} />
            <line vectorEffect={ve} x1={x1 - corner} y1={0} x2={x1} y2={0} />
            <line vectorEffect={ve} x1={x0} y1={height} x2={x0 + corner} y2={height} />
            <line vectorEffect={ve} x1={x1 - corner} y1={height} x2={x1} y2={height} />
            <line vectorEffect={ve} x1={x0} y1={0} x2={x0} y2={corner} />
            <line vectorEffect={ve} x1={x0} y1={height - corner} x2={x0} y2={height} />
            {drawRight ? <line vectorEffect={ve} x1={x1} y1={0} x2={x1} y2={corner} /> : null}
            {drawRight ? <line vectorEffect={ve} x1={x1} y1={height - corner} x2={x1} y2={height} /> : null}
          </g>
        )
      })}
    </svg>
  )
}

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

function renderCharGridTokens(tokens: readonly CharGridToken[], prefix: string): ReactNode {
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
      const style = { '--sj-cg-col': String(group.token.col) } as CSSProperties
      return <span key={`${prefix}-s-${gIdx}`} aria-hidden="true" className="sj-cg-space" style={style} />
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

function renderSingleLineUnit1Row(
  segs: readonly ExerciseFillSegment[],
  renderCore: () => ReactNode,
): ReactNode | null {
  const blankIdx = segs.findIndex((s) => s.kind === 'blank' && s.given !== true)
  const singleBlank = blankIdx !== -1 && segs.filter((s) => s.kind !== 'text').length === 1
  const blankSeg = singleBlank ? segs[blankIdx] : undefined
  const blankSpan = blankSeg?.kind === 'blank' && blankSeg.size ? SINGLE_LINE_SIZE_SPAN[blankSeg.size] : undefined
  if (!singleBlank || blankSpan === undefined) return null
  const beforeText = segs.slice(0, blankIdx).map((s) => (s.kind === 'text' ? s.text : '')).join('')
  const afterText = segs.slice(blankIdx + 1).map((s) => (s.kind === 'text' ? s.text : '')).join('')
  const beforeBuilt = buildCharGridTokens(beforeText, 0)
  const blankCol = beforeBuilt.nextCol
  const afterBuilt = buildCharGridTokens(afterText, blankCol + blankSpan)
  const allTokens = [...beforeBuilt.tokens, ...afterBuilt.tokens]
  const wrapGrid = afterBuilt.nextCol > 15
  const gridStyle = { '--sj-cg-cols': String(afterBuilt.nextCol) } as CSSProperties
  const coreStyle = { '--sj-cg-col': String(blankCol), '--sj-cg-span': String(blankSpan) } as CSSProperties
  return (
    <div className="sj-cg-grid" data-sj-cg-wrap={wrapGrid ? 'true' : undefined} style={gridStyle}>
      {!wrapGrid ? renderCharGridSvg(allTokens, [{ col: blankCol, span: blankSpan }], afterBuilt.nextCol, 20.213, 25.9, false) : null}
      {renderCharGridTokens(beforeBuilt.tokens, 'r-b')}
      <span className="sj-cg-core" style={coreStyle}>{renderCore()}</span>
      {renderCharGridTokens(afterBuilt.tokens, 'r-a')}
    </div>
  )
}

function renderMultiLineGridRow(
  segs: readonly ExerciseFillSegment[],
  renderCore: () => ReactNode,
  key: string,
): ReactNode {
  const allTokens: CharGridToken[] = []
  const blanks: BlankSlot[] = []
  let col = 0
  for (const seg of segs) {
    if (seg.kind === 'text') {
      const built = buildCharGridTokens(seg.text, col)
      allTokens.push(...built.tokens)
      col = built.nextCol
    } else if (seg.kind === 'blank' && seg.given !== true) {
      const span = (seg.size ? MULTI_LINE_SIZE_SPAN[seg.size] : undefined) ?? 2
      blanks.push({ col, span })
      col += span
    }
  }
  const wrapGrid = col > 16 || blanks.length > 8
  const gridStyle = { '--sj-cg-cols': String(col) } as CSSProperties
  if (blanks.length === 0) {
    return (
      <div key={key} className="sj-cg-grid sj-cg-grid-static" data-sj-cg-wrap={wrapGrid ? 'true' : undefined} style={gridStyle}>
        {!wrapGrid ? renderCharGridSvg(allTokens, blanks, col, 25.5, 28.3, true) : null}
        {renderCharGridTokens(allTokens, `${key}-t`)}
        <span className="sr-only">{renderCore()}</span>
      </div>
    )
  }
  if (wrapGrid && blanks.length > 0) {
    return (
      <div key={key} data-sj-cg-multi-blank="true" className="sj-cg-multi-blank">
        {renderCore()}
      </div>
    )
  }
  if (blanks.length === 1) {
    const b0 = blanks[0]!
    const before = allTokens.filter((t) => t.col < b0.col)
    const after = allTokens.filter((t) => t.col >= b0.col + b0.span)
    const coreStyle = { '--sj-cg-col': String(b0.col), '--sj-cg-span': String(b0.span) } as CSSProperties
    return (
      <div key={key} className="sj-cg-grid" style={gridStyle}>
        {renderCharGridSvg(allTokens, blanks, col, 25.5, 28.3, true)}
        {renderCharGridTokens(before, `${key}-b`)}
        <span className="sj-cg-core" data-sj-cg-multi-cell={b0.span > 1 ? 'true' : undefined} style={coreStyle}>{renderCore()}</span>
        {renderCharGridTokens(after, `${key}-a`)}
      </div>
    )
  }
  const multiStyle: Record<string, string> = {}
  blanks.forEach((b, i) => {
    multiStyle[`--sj-b${String(i)}-col`] = String(b.col)
    multiStyle[`--sj-b${String(i)}-span`] = String(b.span)
  })
  return (
    <div key={key} data-sj-cg-multi-blank="true" className="sj-cg-grid sj-cg-grid-multi-blank" style={gridStyle}>
      {renderCharGridSvg(allTokens, blanks, col, 25.5, 28.3, true)}
      {renderCharGridTokens(allTokens, `${key}-m`)}
      <span className="sj-cg-core sj-cg-core-multi" style={multiStyle as CSSProperties}>{renderCore()}</span>
    </div>
  )
}

export function renderSejongCharGridItem(props: FillItemRenderProps, meta: FoundFillItemMeta | null): ReactNode | null {
  const { appearance, itemId, hideNumber, number, prompt, itemMedia, openSamples, renderInlineFlowBody, renderInlineFlowLineRange } = props

  if (appearance === 'sj-number-boxes') return renderNumberBoxesItem(props, meta)
  if (appearance === 'sj-grid-chat') return renderGridChatItem(props, meta)

  if (appearance === 'sj-grid-line' || appearance === 'sj-grid-letter') {
    const isLetter = appearance === 'sj-grid-letter'
    const lines = meta?.lines
    const showNum = !isLetter && !hideNumber && Boolean(meta?.item.sourceLabel)
    const inlineNum = showNum && !prompt
    return (
      <div data-sj-item={itemId} data-sj-grid-line-item={itemId} data-sj-grid-letter={isLetter ? 'true' : undefined} className={isLetter ? 'sj-gl-item sj-grid-letter-box flex flex-col' : 'sj-gl-item flex flex-col'}>
        {(showNum && !inlineNum) || prompt ? (
          <div data-numbered-row={showNum && !inlineNum ? '' : undefined} className="sj-cg-question flex items-baseline">
            {showNum && !inlineNum ? number : null}
            <div className="min-w-0 flex-1">{prompt}</div>
          </div>
        ) : null}
        {isLetter && number ? <span className="sr-only">{number}</span> : null}
        <div data-numbered-row={inlineNum ? '' : undefined} className={inlineNum ? 'sj-gl-row sj-gl-row-inline flex items-baseline' : 'sj-gl-row flex flex-col sm:flex-row sm:items-center'}>
          {inlineNum ? number : null}
          {itemMedia ? <div data-sj-picture="" className="sj-gl-media shrink-0">{itemMedia}</div> : null}
          <div data-sj-lines="" className="sj-gl-lines flex min-w-0 flex-1 flex-col">
            {lines && lines.length > 0
              ? lines.map((line, idx) => (
                  <div key={line.lineId} className="sj-gl-line">{renderInlineFlowLineRange(idx, idx + 1, { mediaPlacement: 'external' })}</div>
                ))
              : renderInlineFlowBody({ mediaPlacement: 'external' })}
          </div>
        </div>
        {openSamples}
      </div>
    )
  }

  if (meta?.lines && meta.lines.length > 0) {
    const customFlag = meta.flagCode ? <SejongPrintedFlagSvg code={meta.flagCode} /> : null
    return (
      <div data-sj-item={itemId} data-sj-char-grid-item={itemId} data-sj-cg-multi="true" data-sj-cg-has-prompt={prompt ? 'true' : undefined} className="sj-cg-item sj-cg-multi flex flex-col">
        {!hideNumber || prompt ? (
          <div data-numbered-row={!hideNumber ? '' : undefined} className="sj-cg-question flex items-baseline">
            {number}<div className="min-w-0 flex-1">{prompt}</div>
          </div>
        ) : null}
        {itemMedia && !customFlag ? <div data-sj-picture="" className="sj-cg-top-media">{itemMedia}</div> : null}
        <div data-sj-lines="" className="sj-cg-multi-rows flex flex-col">
          {meta.lines.map((line, idx) =>
            renderMultiLineGridRow(line.segments, () => renderInlineFlowLineRange(idx, idx + 1, { mediaPlacement: 'external' }), line.lineId),
          )}
        </div>
        {openSamples}
      </div>
    )
  }

  const segs = meta?.segments ?? null
  if (!segs) return null
  const gridRow = renderSingleLineUnit1Row(segs, () => renderInlineFlowBody({ mediaPlacement: 'external' }))
  if (gridRow === null) return renderMultiBlankSegmentsItem(props, meta)
  const customFlag = meta?.flagCode ? <SejongPrintedFlagSvg code={meta.flagCode} /> : null
  return (
    <div data-sj-item={itemId} data-sj-char-grid-item={itemId} className="sj-cg-item flex flex-col">
      <div data-numbered-row={!hideNumber ? '' : undefined} className="sj-cg-question flex items-baseline">
        {number}
        <div className="min-w-0 flex-1">{prompt}</div>
      </div>
      <div className="sj-cg-row flex flex-nowrap items-start">
        {customFlag ? <span data-sj-picture="" className="sj-cg-flag shrink-0">{customFlag}</span> : itemMedia ? <span data-sj-picture="" className="sj-cg-flag shrink-0">{itemMedia}</span> : null}
        {gridRow}
      </div>
      {openSamples}
    </div>
  )
}
