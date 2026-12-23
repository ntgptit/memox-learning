import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'

import { AudioTrigger } from '../../core/blocks/audio-trigger.tsx'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookRenderMode } from '../../core/kit/contract.ts'
import { BookGradeBadge, renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/index.ts'
import type { EbookAnswerValue, EbookItemGradeStatus } from '../../core/schema/index.ts'
import {
  alphaBadge,
  computeLeftNumbers,
  KGIU_DEFAULT_MATCH_BADGES,
  MatchLinesSvg,
  MatchMediaThumb,
  useMatchLineCoords,
  type MatchBlock,
} from './match-helpers.tsx'

export interface KgiuExerciseMatchProps {
  block: MatchBlock
  mode: EbookRenderMode
  answersByItem: Readonly<Record<string, EbookAnswerValue | undefined>>
  statusOf: (itemId: string) => EbookItemGradeStatus | undefined
  lockedOf: (itemId: string) => boolean
  isAnswerRevealed: (itemId: string) => boolean
  onMatch: (itemId: string, optionId: string | null) => void
  rightBadges?: string
}

function cleanAnnouncementLabel(raw: string): string {
  return stripInlineEmphasis(raw).trim().replace(/[.。!?！？,，;；:：…]+$/u, '').trim()
}

export function KgiuExerciseMatch({
  block,
  answersByItem,
  statusOf,
  lockedOf,
  isAnswerRevealed,
  onMatch,
  rightBadges = KGIU_DEFAULT_MATCH_BADGES,
}: KgiuExerciseMatchProps): ReactNode {
  const host = useHost()
  const [activeLeftId, setActiveLeftId] = useState<string | null>(null)
  const [activeRightId, setActiveRightId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState<string>('')
  const containerRef = useRef<HTMLDivElement | null>(null)
  const leftDotRefs = useRef<Map<string, HTMLSpanElement | null>>(new Map())
  const rightDotRefs = useRef<Map<string, HTMLSpanElement | null>>(new Map())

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

  const lines = useMatchLineCoords({
    containerRef,
    leftDotRefs,
    rightDotRefs,
    leftItems,
    pairedOptionOf,
    statusOf,
    isAnswerRevealed,
    correctPairByLeft,
  })

  const columnHeads = block.payload.columnHeads
  const groupProps = (side: 0 | 1) =>
    columnHeads ? { role: 'group', 'aria-label': stripInlineEmphasis(columnHeads[side]) } : undefined
  const leftNumbers = useMemo(() => computeLeftNumbers(leftItems), [leftItems])

  const canPickLeft = leftItems.some((item) => item.given !== true && !lockedOf(item.itemId))

  const connect = (itemId: string, optionId: string) => {
    const left = leftItems.find((item) => item.itemId === itemId)
    if (!left || left.given === true || lockedOf(itemId)) return
    const leftName = cleanAnnouncementLabel(left.label)
    if (pairedOptionOf(itemId) === optionId) {
      onMatch(itemId, null)
      setAnnouncement(host.t('ebook.match.unpairedAnnouncement', { left: leftName }))
    } else {
      onMatch(itemId, optionId)
      setAnnouncement(
        host.t('ebook.match.pairedAnnouncement', {
          left: leftName,
          right: cleanAnnouncementLabel(rightById.get(optionId)?.label ?? ''),
        }),
      )
    }
    setActiveLeftId(null)
    setActiveRightId(null)
  }

  const handleSelectLeft = (itemId: string, label: string) => {
    if (lockedOf(itemId)) return
    if (activeRightId !== null) {
      connect(itemId, activeRightId)
      return
    }
    if (activeLeftId === itemId) {
      setActiveLeftId(null)
      return
    }
    setActiveLeftId(itemId)
    setAnnouncement(host.t('ebook.match.promptSelectRight', { left: cleanAnnouncementLabel(label) }))
  }

  const handleSelectRight = (optionId: string, rightLabel: string) => {
    if (activeLeftId !== null) {
      connect(activeLeftId, optionId)
      return
    }
    if (!canPickLeft) return
    if (activeRightId === optionId) {
      setActiveRightId(null)
      return
    }
    setActiveRightId(optionId)
    setAnnouncement(host.t('ebook.match.promptSelectLeft', { right: cleanAnnouncementLabel(rightLabel) }))
  }

  return (
    <div
      ref={containerRef}
      data-kgiu-match="two-column"
      className="kgiu-match-board relative grid grid-cols-[minmax(0,1fr)_1.25rem_minmax(0,1fr)] items-stretch gap-y-3 sm:grid-cols-[minmax(0,1fr)_4rem_minmax(0,1fr)]"
    >
      <MatchLinesSvg lines={lines} />

      {columnHeads?.map((head, side) => (
        <p key={side} aria-hidden="true" data-match-head={side === 0 ? 'left' : 'right'} className={`kgiu-match-head text-center font-bold ${side === 0 ? 'col-start-1' : 'col-start-3'}`}>
          {renderInlineEmphasis(head)}
        </p>
      ))}

      <div {...groupProps(0)} className="col-start-1 flex flex-col justify-between gap-2.5 sm:gap-3">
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
              <div className="flex items-center gap-1 sm:gap-2">
                {isGiven ? (
                  <div className="kgiu-match-node kgiu-match-given flex min-h-11 min-w-0 flex-1 items-center gap-1 rounded-lg border px-1.5 py-1.5 sm:gap-2 sm:px-3 sm:py-2">
                    <span className="sr-only">{host.t('ebook.exercise.givenLabel')}: </span>
                    {numText ? <span className="kgiu-item-num shrink-0">{renderInlineEmphasis(numText)}</span> : null}
                    <MatchMediaThumb item={left} />
                    <span className={left.labelHidden ? 'sr-only' : 'min-w-0 flex-1 text-pretty'}>
                      {renderInlineEmphasis(left.label)}
                    </span>
                    {pairedIdx !== undefined ? (
                      <span className="kgiu-match-pair-tag hidden shrink-0 font-sans text-xs font-bold sm:inline">{alphaBadge(pairedIdx, rightBadges)}</span>
                    ) : null}
                  </div>
                ) : (
                  <button
                    type="button"
                    data-slot="row"
                    aria-pressed={isActive}
                    data-match-target={activeRightId !== null && !locked ? 'ready' : undefined}
                    disabled={locked}
                    onClick={() => handleSelectLeft(left.itemId, left.label)}
                    data-match-active={isActive ? 'true' : undefined}
                    data-grade-status={st}
                    className="kgiu-match-node flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-lg border px-1.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default sm:gap-2 sm:px-3 sm:py-2"
                  >
                    {numText ? <span className="kgiu-item-num shrink-0">{renderInlineEmphasis(numText)}</span> : null}
                    <MatchMediaThumb item={left} />
                    <span className={left.labelHidden ? 'sr-only' : 'min-w-0 flex-1 text-pretty'}>
                      {renderInlineEmphasis(left.label)}
                    </span>
                    {pairedIdx !== undefined ? (
                      <span data-match-pair-badge="" className="kgiu-match-pair-tag hidden shrink-0 font-sans text-xs font-bold sm:inline">
                        {alphaBadge(pairedIdx, rightBadges)}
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
                  className="kgiu-match-dot size-2 shrink-0 rounded-full sm:size-2.5"
                />
              </div>
              {st || revealed ? (
                <div className="flex flex-wrap items-center gap-2 pl-2">
                  {st && st !== 'unavailable_media' ? (
                    <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} />
                  ) : null}
                  {revealed && correctOpt && correctIdx !== undefined ? (
                    <span data-revealed-answer={left.itemId} className="eb-revealed-answer">
                      {host.t('ebook.exercise.answerPrefix')}: {alphaBadge(correctIdx, rightBadges)}{' '}
                      {correctOpt.labelHidden ? '' : renderInlineEmphasis(correctOpt.label)}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>

      <div {...groupProps(1)} className="col-start-3 flex flex-col justify-between gap-2.5 sm:gap-3">
        {rightOptions.map((opt, optIdx) => {
          const badge = alphaBadge(optIdx, rightBadges)
          const canPick = activeLeftId !== null
          return (
            <div key={opt.optionId} data-match-right={opt.optionId} className="flex items-center gap-1 sm:gap-2">
              <span
                ref={(el) => {
                  rightDotRefs.current.set(opt.optionId, el)
                }}
                aria-hidden="true"
                className="kgiu-match-dot size-2 shrink-0 rounded-full sm:size-2.5"
              />
              <button
                type="button"
                data-slot="row"
                aria-pressed={activeRightId === opt.optionId}
                data-match-active={activeRightId === opt.optionId ? 'true' : undefined}
                data-match-target={canPick ? 'ready' : undefined}
                aria-label={`${badge} ${stripInlineEmphasis(opt.label)}`.trim()}
                onClick={() => handleSelectRight(opt.optionId, opt.label)}
                className="kgiu-match-node flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-lg border px-1.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2 sm:px-3 sm:py-2"
              >
                <span aria-hidden="true" className="kgiu-match-alpha shrink-0 font-sans text-xs font-bold sm:text-sm">{badge}</span>
                <MatchMediaThumb item={opt} />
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

export function createKgiuExerciseMatch(options?: { rightBadges?: string }) {
  const rightBadges = options?.rightBadges ?? KGIU_DEFAULT_MATCH_BADGES
  return function KgiuConfiguredExerciseMatch(props: Omit<KgiuExerciseMatchProps, 'rightBadges'>): ReactNode {
    return <KgiuExerciseMatch {...props} rightBadges={rightBadges} />
  }
}
