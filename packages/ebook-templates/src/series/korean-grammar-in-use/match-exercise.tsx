import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { AudioTrigger } from '../../core/blocks/audio-trigger.tsx'
import { EbookFlagSvg } from '../../core/blocks/flags.tsx'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookRenderMode } from '../../core/kit/contract.ts'
import { BookGradeBadge, renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/index.ts'
import type { EbookAnswerValue, EbookBlock, EbookItemGradeStatus } from '../../core/schema/index.ts'

type MatchBlock = Extract<EbookBlock, { kind: 'exercise-match' }>

const CIRCLED_ALPHA = 'ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣ'

function alphaBadge(index: number): string {
  return index >= 0 && index < CIRCLED_ALPHA.length ? CIRCLED_ALPHA[index]! : `(${String(index + 1)})`
}

function computeLeftNumbers(leftItems: MatchBlock['payload']['leftItems']): string[] {
  const result: string[] = []
  let seqNum = 0
  for (const left of leftItems) {
    if (left.sourceLabel !== undefined) {
      result.push(left.sourceLabel)
    } else if (left.given === true) {
      result.push('')
    } else {
      seqNum += 1
      result.push(`(${String(seqNum)})`)
    }
  }
  return result
}

interface LineCoord {
  key: string
  x1: number
  y1: number
  x2: number
  y2: number
  kind: 'given' | 'user' | 'correct' | 'incorrect' | 'revealed'
}

export function KgiuExerciseMatch({
  block,
  answersByItem,
  statusOf,
  lockedOf,
  isAnswerRevealed,
  onMatch,
}: {
  block: MatchBlock
  mode: EbookRenderMode
  answersByItem: Readonly<Record<string, EbookAnswerValue | undefined>>
  statusOf: (itemId: string) => EbookItemGradeStatus | undefined
  lockedOf: (itemId: string) => boolean
  isAnswerRevealed: (itemId: string) => boolean
  onMatch: (itemId: string, optionId: string | null) => void
}): ReactNode {
  const host = useHost()
  const [activeLeftId, setActiveLeftId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState<string>('')
  const containerRef = useRef<HTMLDivElement | null>(null)
  const leftDotRefs = useRef<Map<string, HTMLSpanElement | null>>(new Map())
  const rightDotRefs = useRef<Map<string, HTMLSpanElement | null>>(new Map())
  const [lines, setLines] = useState<LineCoord[]>([])

  const leftItems = block.payload.leftItems
  const rightOptions = block.payload.rightOptions
  const rightIndexById = useMemo(
    () => new Map(rightOptions.map((opt, idx) => [opt.optionId, idx])),
    [rightOptions],
  )
  const rightById = useMemo(() => new Map(rightOptions.map((opt) => [opt.optionId, opt])), [rightOptions])

  const { givenPairByLeft, correctPairByLeft } = useMemo(() => {
    const given = new Map<string, string>()
    const correct = new Map<string, string>()
    for (const pair of block.payload.pairs) {
      if (!correct.has(pair.itemId)) correct.set(pair.itemId, pair.optionId)
      const left = leftItems.find((item) => item.itemId === pair.itemId)
      if (left?.given === true) given.set(pair.itemId, pair.optionId)
    }
    return { givenPairByLeft: given, correctPairByLeft: correct }
  }, [block.payload.pairs, leftItems])

  const pairedOptionOf = useCallback(
    (itemId: string): string | null => {
      if (givenPairByLeft.has(itemId)) return givenPairByLeft.get(itemId) ?? null
      const ans = answersByItem[itemId]
      return ans?.kind === 'match' ? ans.optionId : null
    },
    [answersByItem, givenPairByLeft],
  )

  const recomputeLines = useCallback(() => {
    const root = containerRef.current
    if (!root) return
    const rootRect = root.getBoundingClientRect()
    if (rootRect.width === 0) return
    const next: LineCoord[] = []
    for (const left of leftItems) {
      const leftDot = leftDotRefs.current.get(left.itemId)
      if (!leftDot) continue
      const lr = leftDot.getBoundingClientRect()
      const x1 = lr.left + lr.width / 2 - rootRect.left
      const y1 = lr.top + lr.height / 2 - rootRect.top

      const optId = pairedOptionOf(left.itemId)
      if (optId) {
        const rightDot = rightDotRefs.current.get(optId)
        if (rightDot) {
          const rr = rightDot.getBoundingClientRect()
          const st = left.given === true ? undefined : statusOf(left.itemId)
          next.push({
            key: `u-${left.itemId}-${optId}`,
            x1,
            y1,
            x2: rr.left + rr.width / 2 - rootRect.left,
            y2: rr.top + rr.height / 2 - rootRect.top,
            kind: left.given === true ? 'given' : st === 'correct' ? 'correct' : st === 'incorrect' ? 'incorrect' : 'user',
          })
        }
      }
      if (isAnswerRevealed(left.itemId)) {
        const correctOptId = correctPairByLeft.get(left.itemId)
        if (correctOptId && correctOptId !== optId) {
          const rightDot = rightDotRefs.current.get(correctOptId)
          if (rightDot) {
            const rr = rightDot.getBoundingClientRect()
            next.push({
              key: `r-${left.itemId}-${correctOptId}`,
              x1,
              y1,
              x2: rr.left + rr.width / 2 - rootRect.left,
              y2: rr.top + rr.height / 2 - rootRect.top,
              kind: 'revealed',
            })
          }
        }
      }
    }
    setLines(next)
  }, [leftItems, pairedOptionOf, statusOf, isAnswerRevealed, correctPairByLeft])

  useLayoutEffect(() => {
    recomputeLines()
    const root = containerRef.current
    if (!root || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => recomputeLines())
    observer.observe(root)
    return () => observer.disconnect()
  }, [recomputeLines])

  const leftNumbers = useMemo(() => computeLeftNumbers(leftItems), [leftItems])

  const renderMediaThumb = (item: { flagCode?: string; assetId?: string; alt?: string; label: string }) => {
    if (item.flagCode) return <EbookFlagSvg code={item.flagCode} className="size-8 shrink-0" />
    if (!item.assetId) return null
    const src = host.resolveMediaUrl(item.assetId)
    const meta = host.resolveMediaMeta?.(item.assetId)
    const useMetaAlt = host.showTranslation && Boolean(meta?.alt)
    const rawAlt = useMetaAlt ? meta!.alt! : (item.alt ?? meta?.alt ?? item.label)
    const aspectStyle =
      meta?.width && meta?.height ? { aspectRatio: `${String(meta.width)} / ${String(meta.height)}` } : undefined
    if (src) {
      return (
        <img
          src={src}
          alt={stripInlineEmphasis(rawAlt)}
          data-media-slot={item.assetId}
          className="max-h-24 w-auto max-w-full rounded object-contain sm:max-h-32"
        />
      )
    }
    return (
      <div
        role="img"
        aria-label={stripInlineEmphasis(rawAlt)}
        lang={useMetaAlt ? host.translationLang : undefined}
        data-media-slot={item.assetId}
        style={aspectStyle}
        className="eb-image-placeholder flex max-h-24 min-h-14 w-24 items-center justify-center rounded border border-dashed border-border p-1.5 text-center text-xs sm:max-h-32 sm:w-32"
      >
        {renderInlineEmphasis(rawAlt)}
      </div>
    )
  }

  const handleSelectLeft = (itemId: string, label: string) => {
    if (lockedOf(itemId)) return
    if (activeLeftId === itemId) {
      setActiveLeftId(null)
      return
    }
    setActiveLeftId(itemId)
    setAnnouncement(host.t('ebook.match.promptSelectRight', { left: stripInlineEmphasis(label) }))
  }

  const handleSelectRight = (optionId: string, rightLabel: string) => {
    if (activeLeftId === null) return
    const left = leftItems.find((item) => item.itemId === activeLeftId)
    if (!left || left.given === true || lockedOf(left.itemId)) return
    const current = pairedOptionOf(left.itemId)
    if (current === optionId) {
      onMatch(left.itemId, null)
      setAnnouncement(host.t('ebook.match.unpairedAnnouncement', { left: stripInlineEmphasis(left.label) }))
    } else {
      onMatch(left.itemId, optionId)
      setAnnouncement(
        host.t('ebook.match.pairedAnnouncement', {
          left: stripInlineEmphasis(left.label),
          right: stripInlineEmphasis(rightLabel),
        }),
      )
    }
    setActiveLeftId(null)
  }

  return (
    <div
      ref={containerRef}
      data-kgiu-match="two-column"
      className="kgiu-match-board relative grid grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] items-stretch gap-y-3 sm:grid-cols-[minmax(0,1fr)_4rem_minmax(0,1fr)]"
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible"
      >
        {lines.map((line) => (
          <line
            key={line.key}
            x1={line.x1}
            y1={line.y1}
            x2={line.x2}
            y2={line.y2}
            data-match-line={line.kind}
            className={`kgiu-match-line kgiu-match-line-${line.kind}`}
            strokeWidth={line.kind === 'given' ? 2 : 2.4}
            strokeDasharray={line.kind === 'given' || line.kind === 'revealed' ? '5 4' : undefined}
            strokeLinecap="round"
          />
        ))}
      </svg>

      <div className="col-start-1 flex flex-col justify-between gap-3">
        {leftItems.map((left, idx) => {
          const isGiven = left.given === true
          const locked = isGiven || lockedOf(left.itemId)
          const st = isGiven ? undefined : statusOf(left.itemId)
          const pairedOptId = pairedOptionOf(left.itemId)
          const pairedIdx = pairedOptId ? rightIndexById.get(pairedOptId) : undefined
          const revealed = isAnswerRevealed(left.itemId)
          const correctOptId = correctPairByLeft.get(left.itemId)
          const correctIdx = correctOptId ? rightIndexById.get(correctOptId) : undefined
          const correctOpt = correctOptId ? rightById.get(correctOptId) : undefined
          const isActive = activeLeftId === left.itemId
          const numText = leftNumbers[idx] ?? ''

          return (
            <div key={left.itemId} data-match-left={left.itemId} data-given={isGiven ? 'true' : undefined} className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                {isGiven ? (
                  <div className="kgiu-match-node kgiu-match-given flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border px-3 py-2">
                    <span className="sr-only">{host.t('ebook.exercise.givenLabel')}: </span>
                    {numText ? <span className="kgiu-item-num shrink-0">{renderInlineEmphasis(numText)}</span> : null}
                    {renderMediaThumb(left)}
                    <span className={left.labelHidden ? 'sr-only' : 'min-w-0 flex-1 text-pretty'}>
                      {renderInlineEmphasis(left.label)}
                    </span>
                    {pairedIdx !== undefined ? (
                      <span className="kgiu-match-pair-tag shrink-0 font-sans text-xs font-bold">
                        {alphaBadge(pairedIdx)}
                      </span>
                    ) : null}
                  </div>
                ) : (
                  <button
                    type="button"
                    data-slot="row"
                    aria-pressed={isActive}
                    disabled={locked}
                    onClick={() => handleSelectLeft(left.itemId, left.label)}
                    data-match-active={isActive ? 'true' : undefined}
                    data-grade-status={st}
                    className="kgiu-match-node flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default"
                  >
                    {numText ? <span className="kgiu-item-num shrink-0">{renderInlineEmphasis(numText)}</span> : null}
                    {renderMediaThumb(left)}
                    <span className={left.labelHidden ? 'sr-only' : 'min-w-0 flex-1 text-pretty'}>
                      {renderInlineEmphasis(left.label)}
                    </span>
                    {pairedIdx !== undefined ? (
                      <span data-match-pair-badge="" className="kgiu-match-pair-tag shrink-0 font-sans text-xs font-bold">
                        {alphaBadge(pairedIdx)}
                      </span>
                    ) : null}
                  </button>
                )}
                {left.audioCue ? <AudioTrigger cue={left.audioCue} /> : null}
                <span
                  ref={(el) => {
                    leftDotRefs.current.set(left.itemId, el)
                  }}
                  aria-hidden="true"
                  className="kgiu-match-dot size-2.5 shrink-0 rounded-full"
                />
              </div>
              {st || revealed ? (
                <div className="flex flex-wrap items-center gap-2 pl-2">
                  {st && st !== 'unavailable_media' ? (
                    <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} />
                  ) : null}
                  {revealed && correctOpt && correctIdx !== undefined ? (
                    <span data-revealed-answer={left.itemId} className="eb-revealed-answer">
                      {host.t('ebook.exercise.answerPrefix')}: {alphaBadge(correctIdx)}{' '}
                      {correctOpt.labelHidden ? '' : renderInlineEmphasis(correctOpt.label)}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>

      <div className="col-start-3 flex flex-col justify-between gap-3">
        {rightOptions.map((opt, optIdx) => {
          const badge = alphaBadge(optIdx)
          const canPick = activeLeftId !== null
          return (
            <div key={opt.optionId} data-match-right={opt.optionId} className="flex items-center gap-2">
              <span
                ref={(el) => {
                  rightDotRefs.current.set(opt.optionId, el)
                }}
                aria-hidden="true"
                className="kgiu-match-dot size-2.5 shrink-0 rounded-full"
              />
              <button
                type="button"
                data-slot="row"
                data-match-target={canPick ? 'ready' : undefined}
                aria-label={`${badge} ${stripInlineEmphasis(opt.label)}`.trim()}
                onClick={() => handleSelectRight(opt.optionId, opt.label)}
                className="kgiu-match-node flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span aria-hidden="true" className="kgiu-match-alpha shrink-0 font-sans text-sm font-bold">
                  {badge}
                </span>
                {renderMediaThumb(opt)}
                <span className={opt.labelHidden ? 'sr-only' : 'min-w-0 flex-1 text-pretty'}>
                  {renderInlineEmphasis(opt.label)}
                </span>
              </button>
            </div>
          )
        })}
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  )
}
