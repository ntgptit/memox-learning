import type { ReactNode } from 'react'

import type { EbookBlock } from '../../../core/schema/index.ts'

interface BodyMapPart {
  readonly key: string
  readonly num: number
  readonly side: 'left' | 'right'
  readonly vocabId: string
  readonly lineId: string
  readonly cx: number
  readonly cy: number
  readonly rx: number
  readonly ry: number
  readonly rot?: number
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
  readonly bx: number
  readonly by: number
}

const BODY_MAP_PARTS: readonly BodyMapPart[] = [
  { key: 'head', num: 1, side: 'left', vocabId: 'v-head', lineId: 'l-head', cx: 259.9, cy: 155.5, rx: 22.0, ry: 22.0, x1: 237.9, y1: 152.0, x2: 196.0, y2: 152.0, bx: 226.0, by: 147.0 },
  { key: 'neck', num: 2, side: 'right', vocabId: 'v-neck', lineId: 'l-neck', cx: 259.9, cy: 189.0, rx: 14.5, ry: 5.2, x1: 274.4, y1: 188.5, x2: 326.0, y2: 174.0, bx: 287.0, by: 186.0 },
  { key: 'belly', num: 3, side: 'left', vocabId: 'v-belly', lineId: 'l-belly', cx: 260.5, cy: 252.0, rx: 22.5, ry: 22.5, x1: 238.0, y1: 252.0, x2: 196.0, y2: 244.0, bx: 226.0, by: 249.0 },
  { key: 'arm', num: 4, side: 'right', vocabId: 'v-arm', lineId: 'l-arm', cx: 299.5, cy: 240.0, rx: 12.2, ry: 42.0, rot: -6, x1: 311.5, y1: 240.0, x2: 326.0, y2: 236.0, bx: 318.0, by: 236.0 },
  { key: 'hand', num: 5, side: 'right', vocabId: 'v-hand', lineId: 'l-hand', cx: 301.5, cy: 299.0, rx: 12.4, ry: 12.4, x1: 313.5, y1: 302.0, x2: 326.0, y2: 305.0, bx: 318.0, by: 306.0 },
  { key: 'leg', num: 6, side: 'left', vocabId: 'v-leg', lineId: 'l-leg', cx: 240.0, cy: 355.0, rx: 12.5, ry: 50.0, rot: 4, x1: 227.5, y1: 355.0, x2: 196.0, y2: 362.0, bx: 217.0, by: 355.0 },
  { key: 'foot', num: 7, side: 'right', vocabId: 'v-foot', lineId: 'l-foot', cx: 288.8, cy: 420.0, rx: 13.0, ry: 12.0, x1: 301.5, y1: 416.0, x2: 326.0, y2: 404.0, bx: 309.0, by: 412.0 },
]

export function SejongBodyMapOverlay(): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="210.4 138.9 101.2 292.5"
      preserveAspectRatio="xMidYMid meet"
      className="sj-body-map-svg pointer-events-none absolute inset-0 size-full overflow-visible"
      fill="none"
    >
      {BODY_MAP_PARTS.map((p) => (
        <g key={p.key} data-sj-body-part={p.key} data-sj-vocab-id={p.vocabId} data-sj-line-id={p.lineId}>
          <ellipse
            cx={p.cx}
            cy={p.cy}
            rx={p.rx}
            ry={p.ry}
            transform={p.rot !== undefined ? `rotate(${String(p.rot)} ${String(p.cx)} ${String(p.cy)})` : undefined}
            className="sj-body-ring"
          />
          <line x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} className="sj-body-leader" />
          <g className="sj-body-num-tag">
            <circle cx={p.bx} cy={p.by} r="6.8" className="sj-body-num-circle" />
            <text x={p.bx} y={p.by + 2.7} textAnchor="middle" className="sj-body-num-text">{p.num}</text>
          </g>
        </g>
      ))}
    </svg>
  )
}

type VocabGridBlock = Extract<EbookBlock, { kind: 'vocab-grid' }>
type ExampleBoxBlock = Extract<EbookBlock, { kind: 'example-box' }>

function partMetaForVocab(vocabId: string, idx: number): BodyMapPart {
  return BODY_MAP_PARTS.find((p) => p.vocabId === vocabId) ?? BODY_MAP_PARTS[idx] ?? BODY_MAP_PARTS[0]!
}

function findExampleForPart(
  examples: readonly ExampleBoxBlock[],
  part: BodyMapPart,
  idx: number,
  used: Set<string>,
): ExampleBoxBlock | undefined {
  const byLine = examples.find(
    (ex) => !used.has(ex.blockId) && ex.payload.lines.some((l) => l.lineId === part.lineId),
  )
  if (byLine) {
    used.add(byLine.blockId)
    return byLine
  }
  const byIdx = examples[idx]
  if (byIdx && !used.has(byIdx.blockId)) {
    used.add(byIdx.blockId)
    return byIdx
  }
  return undefined
}

export function SejongBodyMapLayout({
  blocks,
  renderBlock,
}: {
  blocks: readonly EbookBlock[]
  renderBlock: (block: EbookBlock) => ReactNode
}): ReactNode {
  const headings = blocks.filter((b) => b.kind === 'section-heading')
  const figure = blocks.find((b) => b.kind === 'illustration')
  const vocabBlock = blocks.find((b): b is VocabGridBlock => b.kind === 'vocab-grid' && b.appearance === 'sj-body-map')
  const exampleBlocks = blocks.filter((b): b is ExampleBoxBlock => b.kind === 'example-box' && b.appearance === 'sj-body-map')
  const usedExamples = new Set<string>()
  const paired = (vocabBlock?.payload.entries ?? []).map((entry, idx) => {
    const part = partMetaForVocab(entry.vocabId, idx)
    const exBlock = findExampleForPart(exampleBlocks, part, idx, usedExamples)
    const singleVocab: VocabGridBlock = {
      ...vocabBlock!,
      blockId: `${vocabBlock!.blockId}~${entry.vocabId}`,
      payload: { columns: 1, entries: [entry] },
    }
    return { entry, part, singleVocab, exBlock }
  })
  const leftovers = blocks.filter(
    (b) =>
      b.kind !== 'section-heading' &&
      b !== figure &&
      b !== vocabBlock &&
      !usedExamples.has(b.blockId),
  )
  const leftPairs = paired.filter((p) => p.part.side === 'left')
  const rightPairs = paired.filter((p) => p.part.side === 'right')

  const renderPair = (item: (typeof paired)[number]) => (
    <div
      key={item.entry.vocabId}
      data-sj-bm-entry={item.part.key}
      data-sj-bm-num={String(item.part.num)}
      data-sj-bm-side={item.part.side}
      style={{ '--sj-bm-order': item.part.num } as React.CSSProperties}
      className={`sj-bm-entry sj-bm-entry-${item.part.side} flex flex-col`}
    >
      <div className="sj-bm-term-row flex items-center gap-1.5">
        <span aria-hidden="true" className="sj-bm-badge inline-flex shrink-0 items-center justify-center tabular-nums">{item.part.num}</span>
        <div className="sj-bm-vocab min-w-0 flex-1">{renderBlock(item.singleVocab)}</div>
      </div>
      {item.exBlock ? <div className="sj-bm-example">{renderBlock(item.exBlock)}</div> : null}
    </div>
  )

  return (
    <>
      {headings.map((b) => renderBlock(b))}
      <div data-sj-body-map-grid="true" className="sj-bm-diagram flex flex-col sm:grid">
        <div className="sj-bm-col sj-bm-col-left flex flex-col">
          {leftPairs.map(renderPair)}
        </div>
        <div className="sj-bm-col sj-bm-col-center flex flex-col items-center">
          {figure ? renderBlock(figure) : null}
        </div>
        <div className="sj-bm-col sj-bm-col-right flex flex-col">
          {rightPairs.map(renderPair)}
        </div>
      </div>
      {leftovers.map((b) => renderBlock(b))}
    </>
  )
}
