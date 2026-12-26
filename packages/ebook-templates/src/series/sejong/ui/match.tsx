import { Fragment, useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { AudioTrigger } from '../../../core/blocks/audio-trigger.tsx'
import { EbookFlagSvg } from '../../../core/blocks/flags.tsx'
import { resolveTranslation } from '../../../core/blocks/translation-text.ts'
import { useHost } from '../../../core/kit/context.tsx'
import type { EbookOptionalCapabilities } from '../../../core/kit/contract.ts'
import { BookGradeBadge, renderInlineEmphasis, splitOptionBadge, stripInlineEmphasis } from '../../../core/primitives/index.ts'
import { translationKey } from '../../../core/schema/index.ts'
import { isCutAssetId, isRoundAssetId } from './block-lookup.tsx'
import { useSejongBlockAppearance } from './frames.tsx'

type SejongMatchProps = Parameters<NonNullable<EbookOptionalCapabilities['ExerciseMatch']>>[0]

interface LineCoord {
  readonly key: string
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
  readonly kind: 'given' | 'user' | 'correct' | 'incorrect' | 'revealed'
}

function cleanLabel(raw: string): string {
  return stripInlineEmphasis(raw).trim().replace(/[.。!?！？,，;；:：…]+$/u, '').trim()
}

function renderMatchLeftLabel(raw: string): ReactNode {
  if (!/_{3,}/.test(raw)) return renderInlineEmphasis(raw)
  return raw.split(/(_{3,})/).map((part, idx) =>
    /^_{3,}$/.test(part) ? (
      <Fragment key={idx}><span data-sj-blank="" aria-hidden="true" className="sj-match-blank" /><span className="sr-only">빈칸</span></Fragment>
    ) : (
      <Fragment key={idx}>{renderInlineEmphasis(part)}</Fragment>
    ),
  )
}

function MatchThumb({
  item,
  variant,
}: {
  item: { flagCode?: string; assetId?: string; alt?: string; label: string }
  variant: 'flag' | 'portrait'
}): ReactNode {
  const host = useHost()
  if (item.flagCode) return <EbookFlagSvg code={item.flagCode} className="sj-match-flag shrink-0" />
  if (!item.assetId) return null
  const src = host.resolveMediaUrl(item.assetId)
  const alt = stripInlineEmphasis(item.alt ?? item.label)
  const isCut = isCutAssetId(item.assetId)
  const isRound = isRoundAssetId(item.assetId)
  const cls = variant === 'flag' ? 'sj-match-flag shrink-0' : 'sj-match-portrait shrink-0'
  if (src) return <img src={src} alt={alt} decoding="async" data-media-slot={item.assetId} data-sj-cut={isCut ? 'true' : undefined} data-sj-round={isRound ? 'true' : undefined} className={cls} />
  return (
    <span role="img" aria-label={alt} data-media-slot={item.assetId} data-sj-cut={isCut ? 'true' : undefined} data-sj-round={isRound ? 'true' : undefined} className={`${cls} eb-image-placeholder inline-flex items-center justify-center rounded border border-dashed text-xs`}>
      {alt.slice(0, 12)}
    </span>
  )
}

export const SejongExerciseMatch: NonNullable<EbookOptionalCapabilities['ExerciseMatch']> = ({
  block,
  answersByItem,
  statusOf,
  lockedOf,
  isAnswerRevealed,
  onMatch,
}: SejongMatchProps): ReactNode => {
  const host = useHost()
  const blockAppearance = useSejongBlockAppearance()
  const isChain = blockAppearance === 'sj-match-chain'
  const [activeLeftId, setActiveLeftId] = useState<string | null>(null)
  const [activeRightId, setActiveRightId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [lines, setLines] = useState<readonly LineCoord[]>([])
  const boardRef = useRef<HTMLDivElement | null>(null)
  const leftDotRefs = useRef<Map<string, HTMLSpanElement | null>>(new Map())
  const rightDotRefs = useRef<Map<string, HTMLSpanElement | null>>(new Map())

  const { leftItems, rightOptions, pairs } = block.payload
  const hasRightVisual = rightOptions.some((opt) => Boolean(opt.assetId || opt.flagCode))
  const hasLeftVisual = leftItems.some((left) => Boolean(left.assetId || left.flagCode))
  const bothVisual = hasLeftVisual && hasRightVisual
  const matchKind = hasRightVisual ? 'word-to-flag' : hasLeftVisual ? 'portrait-to-text' : 'text-to-text'
  const chainPart = isChain ? (hasRightVisual ? 'left' : 'right') : undefined
  const chainTextOnly = chainPart === 'right' && !hasLeftVisual

  const rightById = useMemo(() => new Map(rightOptions.map((opt) => [opt.optionId, opt])), [rightOptions])
  const { givenByLeft, correctByLeft } = useMemo(() => {
    const given = new Map<string, string>()
    const correct = new Map<string, string>()
    for (const pair of pairs) {
      if (!correct.has(pair.itemId)) correct.set(pair.itemId, pair.optionId)
      if (leftItems.find((item) => item.itemId === pair.itemId)?.given === true) given.set(pair.itemId, pair.optionId)
    }
    return { givenByLeft: given, correctByLeft: correct }
  }, [pairs, leftItems])

  const pairedOptionOf = useCallback(
    (itemId: string): string | null => {
      if (givenByLeft.has(itemId)) return givenByLeft.get(itemId) ?? null
      const ans = answersByItem[itemId]
      return ans?.kind === 'match' ? ans.optionId : null
    },
    [answersByItem, givenByLeft],
  )

  const recompute = useCallback(() => {
    const root = boardRef.current
    if (!root) return
    const rr = root.getBoundingClientRect()
    if (rr.width === 0) return
    const next: LineCoord[] = []
    const pushLine = (key: string, ld: HTMLSpanElement, rd: HTMLSpanElement, kind: LineCoord['kind']) => {
      const lr = ld.getBoundingClientRect()
      const rRect = rd.getBoundingClientRect()
      next.push({
        key,
        x1: lr.left + lr.width / 2 - rr.left,
        y1: lr.top + lr.height / 2 - rr.top,
        x2: rRect.left + rRect.width / 2 - rr.left,
        y2: rRect.top + rRect.height / 2 - rr.top,
        kind,
      })
    }
    for (const left of leftItems) {
      const ld = leftDotRefs.current.get(left.itemId)
      if (!ld) continue
      const optId = pairedOptionOf(left.itemId)
      const rd = optId ? rightDotRefs.current.get(optId) : null
      if (optId && rd) {
        const st = left.given === true ? undefined : statusOf(left.itemId)
        pushLine(`u-${left.itemId}-${optId}`, ld, rd, left.given === true ? 'given' : st === 'correct' ? 'correct' : st === 'incorrect' ? 'incorrect' : 'user')
      }
      if (isAnswerRevealed(left.itemId)) {
        const cOptId = correctByLeft.get(left.itemId)
        const crd = cOptId && cOptId !== optId ? rightDotRefs.current.get(cOptId) : null
        if (cOptId && crd) pushLine(`r-${left.itemId}-${cOptId}`, ld, crd, 'revealed')
      }
    }
    setLines(next)
  }, [correctByLeft, isAnswerRevealed, leftItems, pairedOptionOf, statusOf])

  useLayoutEffect(() => {
    recompute()
    const root = boardRef.current
    if (!root) return
    const obs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => recompute()) : null
    obs?.observe(root)
    const leftCol = root.querySelector('.sj-match-col-left')
    if (leftCol) obs?.observe(leftCol)
    const mut = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => recompute()) : null
    mut?.observe(root, { childList: true, attributes: true, subtree: true, attributeFilter: ['style', 'class'] })
    return () => {
      obs?.disconnect()
      mut?.disconnect()
    }
  }, [recompute, host.showTranslation, host.translations])

  const labelTranslation = (left: (typeof leftItems)[number]): string | undefined =>
    left.labelHidden || leftItems.some((other) => other !== left && other.label === left.label)
      ? undefined
      : resolveTranslation(host, translationKey.item(left.itemId), left.label)

  const canPickLeft = leftItems.some((item) => item.given !== true && !lockedOf(item.itemId))

  const connect = (itemId: string, optionId: string) => {
    const left = leftItems.find((item) => item.itemId === itemId)
    if (!left || left.given === true || lockedOf(itemId)) return
    const leftName = cleanLabel(left.label)
    if (pairedOptionOf(itemId) === optionId) {
      onMatch(itemId, null)
      setAnnouncement(host.t('ebook.match.unpairedAnnouncement', { left: leftName }))
    } else {
      onMatch(itemId, optionId)
      setAnnouncement(host.t('ebook.match.pairedAnnouncement', { left: leftName, right: cleanLabel(rightById.get(optionId)?.label ?? '') }))
    }
    setActiveLeftId(null)
    setActiveRightId(null)
  }

  const handleLeft = (itemId: string, label: string) => {
    if (lockedOf(itemId)) return
    if (activeRightId !== null) return connect(itemId, activeRightId)
    if (activeLeftId === itemId) return setActiveLeftId(null)
    setActiveLeftId(itemId)
    setAnnouncement(host.t('ebook.match.promptSelectRight', { left: cleanLabel(label) }))
  }

  const handleRight = (optionId: string, label: string) => {
    if (activeLeftId !== null) return connect(activeLeftId, optionId)
    if (!canPickLeft) return
    if (activeRightId === optionId) return setActiveRightId(null)
    setActiveRightId(optionId)
    setAnnouncement(host.t('ebook.match.promptSelectLeft', { right: cleanLabel(label) }))
  }

  return (
    <div
      ref={boardRef}
      data-sj-match={matchKind}
      data-sj-both-visual={bothVisual ? 'true' : undefined}
      data-sj-chain-part={chainPart}
      data-sj-chain-text-only={chainTextOnly ? 'true' : undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setActiveLeftId(null)
          setActiveRightId(null)
        }
      }}
      className={`sj-match-board sj-match-board-${matchKind} relative`}
    >
      <svg aria-hidden="true" className="sj-match-svg pointer-events-none absolute inset-0 z-10 size-full overflow-visible">
        {lines.map((line) => (
          <line
            key={line.key}
            x1={line.x1}
            y1={line.y1}
            x2={line.x2}
            y2={line.y2}
            data-match-line={line.kind}
            className={`sj-match-line sj-match-line-${line.kind}`}
            strokeDasharray={line.kind === 'given' || line.kind === 'revealed' ? '5 4' : undefined}
            strokeLinecap="round"
          />
        ))}
      </svg>

      <div data-sj-items="" className="sj-match-col sj-match-col-left">
        {leftItems.map((left, idx) => {
          const isGiven = left.given === true
          const locked = isGiven || lockedOf(left.itemId)
          const st = isGiven ? undefined : statusOf(left.itemId)
          const revealed = isAnswerRevealed(left.itemId)
          const isActive = activeLeftId === left.itemId
          const numText = left.sourceLabel ?? `${String(idx + 1)})`
          const pairedId = pairedOptionOf(left.itemId)
          const pairedOpt = pairedId ? rightById.get(pairedId) : undefined
          const pairDescId = pairedOpt ? `sj-match-pair-${block.blockId}-${left.itemId}` : undefined
          const translated = chainTextOnly ? undefined : labelTranslation(left)
          const labelSpan = <span className={left.labelHidden ? 'sr-only' : 'sj-match-word'}>{renderMatchLeftLabel(left.label)}</span>
          return (
            <div key={left.itemId} data-sj-item={left.itemId} data-match-left={left.itemId} style={{ gridRow: idx + 1 }} className="sj-match-item-wrap sj-match-item-left">
              <button type="button" aria-pressed={isActive} aria-label={chainPart === 'right' ? `${cleanLabel(numText)} ${cleanLabel(left.label)}`.trim() : undefined} aria-describedby={pairDescId} disabled={locked} data-match-active={isActive ? 'true' : undefined} data-grade-status={st} onClick={() => handleLeft(left.itemId, left.label)} className="sj-match-node sj-match-node-left flex min-h-11 items-center text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <span data-sj-number="" className="sj-match-num shrink-0 tabular-nums">{renderInlineEmphasis(numText)}</span>
                <MatchThumb item={left} variant="portrait" />
                {translated ? (
                  <span className="sj-match-label-col flex min-w-0 flex-col">
                    {labelSpan}
                    <span lang={host.translationLang} className="sj-gloss sj-match-gloss text-pretty">{renderInlineEmphasis(translated)}</span>
                  </span>
                ) : labelSpan}
                <span ref={(el) => { leftDotRefs.current.set(left.itemId, el) }} aria-hidden="true" className="sj-match-dot shrink-0" />
              </button>
              {pairDescId && pairedOpt ? (
                <span id={pairDescId} data-match-pair-desc={left.itemId} className="sr-only">
                  {host.t('ebook.match.pairedAnnouncement', { left: cleanLabel(left.label), right: cleanLabel(pairedOpt.label) })}
                </span>
              ) : null}
              {left.audioCue ? <AudioTrigger cue={left.audioCue} /> : null}
              {st && st !== 'unavailable_media' ? <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} /> : null}
              {revealed ? (
                <span data-revealed-answer={left.itemId} className="eb-revealed-answer text-xs">
                  {host.t('ebook.exercise.answerPrefix')}: {cleanLabel(rightById.get(correctByLeft.get(left.itemId) ?? '')?.label ?? '')}
                </span>
              ) : null}
            </div>
          )
        })}
      </div>

      <div data-sj-items="" className="sj-match-col sj-match-col-right">
        {rightOptions.map((opt, optIdx) => {
          const { badge, caption } = splitOptionBadge(opt.label, optIdx)
          const isActive = activeRightId === opt.optionId
          const visual = Boolean(opt.assetId || opt.flagCode)
          const accessibleName = visual ? (caption ? `${badge} ${caption}` : badge) : stripInlineEmphasis(opt.label)
          return (
            <div key={opt.optionId} data-sj-item={opt.optionId} data-match-right={opt.optionId} style={{ gridRow: optIdx + 1 }} className="sj-match-item-wrap sj-match-item-right">
              <button type="button" aria-pressed={isActive} aria-label={accessibleName} data-match-active={isActive ? 'true' : undefined} onClick={() => handleRight(opt.optionId, opt.label)} className="sj-match-node sj-match-node-right flex min-h-11 items-center text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <span ref={(el) => { rightDotRefs.current.set(opt.optionId, el) }} aria-hidden="true" className="sj-match-dot shrink-0" />
                {visual ? <span aria-hidden="true" className="sj-match-badge shrink-0">{badge}</span> : null}
                <MatchThumb item={opt} variant="flag" />
                {!visual ? <span className="sj-match-opt-text">{renderInlineEmphasis(opt.label)}</span> : null}
              </button>
            </div>
          )
        })}
      </div>

      <div role="status" aria-live="polite" className="sr-only">{announcement}</div>
    </div>
  )
}
