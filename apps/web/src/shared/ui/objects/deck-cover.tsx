import { useState, type ReactNode } from 'react'

import { Progress } from '@/components/ui/progress'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'

import { CoverIllustration } from '../illustration/cover-illustration'

const LIFT = 'transition duration-200 ease-out lift:deck-stack-lifted motion-safe:lift:-translate-y-1 motion-safe:press:translate-y-0 motion-reduce:transition-none'
const FACE_TRANSITION = 'transition-shadow duration-200 motion-reduce:transition-none'

export type DeckCoverSize = 'tile' | 'hero'
export type DeckCoverKind = 'deck' | 'folder' | 'curated'

const SIZE: Readonly<Record<DeckCoverSize, string>> = {
  tile: '@container h-27 md:h-48 large-type:h-36 large-type:md:h-55',
  hero: '@container h-36 md:h-58',
}

export const DECK_COVER_TILE_CAPTION_TOP = 'top-54 large-type:top-61'

export interface DeckCoverProps {
  kind?: DeckCoverKind
  pair?: string
  dueBadge?: string
  reserveTopRow?: boolean
  image?: string
  illustration?: { key?: number | null; seed: string }
  size?: DeckCoverSize
  part?: string
  className?: string
}

const partOf = (part: string | undefined, name: string) => (part === undefined ? undefined : `${part}/${name}`)

function DeckTopRow({ pair, dueBadge, reserveTopRow, part }: { pair?: string; dueBadge?: string; reserveTopRow: boolean; part?: string }) {
  const hasPair = pair !== undefined && pair !== ''
  const hasDue = dueBadge !== undefined && dueBadge !== ''
  if (!hasPair && !hasDue && !reserveTopRow) return null
  return (
    <div data-slot="deck-cover-top" className="relative flex min-h-6 shrink-0 items-center justify-between gap-2 md:min-h-6.5">
      {hasPair ? (
        <span data-chip="" data-part={partOf(part, 'cv/pr')} className="inline-flex min-h-6 items-center rounded-full bg-object/90 px-2.5 text-pillar-vocab-foreground ring-1 ring-inset ring-pillar-vocab-foreground/15 backdrop-blur-sm type-label md:min-h-6.5">
          {pair}
        </span>
      ) : null}
      {hasDue ? (
        <span data-chip="" data-part={partOf(part, 'cv/due')} className="inline-flex min-h-6 shrink-0 items-center gap-1.5 rounded-full bg-object/90 px-2.5 text-pillar-vocab-foreground ring-1 ring-inset ring-pillar-vocab-foreground/15 backdrop-blur-sm type-label md:min-h-6.5">
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary" />
          {dueBadge}
        </span>
      ) : null}
    </div>
  )
}

function DeckArt({
  liveImage,
  onImageError,
  illustration,
  seed,
  part,
  size,
}: {
  liveImage?: string
  onImageError: () => void
  illustration?: { key?: number | null; seed: string }
  seed: string
  part?: string
  size: DeckCoverSize
}) {
  if (liveImage !== undefined) {
    return <img data-part={partOf(part, 'cv/co')} src={liveImage} alt="" onError={onImageError} className="max-h-full max-w-full object-contain" />
  }
  return <CoverIllustration illustrationKey={illustration?.key} seed={seed} part={partOf(part, 'cv/co')} className={cn('h-full w-auto max-w-full', size === 'hero' ? 'max-h-22 md:max-h-34' : 'max-h-14 md:max-h-26')} />
}

export function DeckCover({ kind = 'deck', pair, dueBadge, reserveTopRow = false, image, illustration, size = 'tile', part, className }: DeckCoverProps) {
  const trimmedImage = image?.trim() || undefined
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const liveImage = trimmedImage !== undefined && failedSrc !== trimmedImage ? trimmedImage : undefined
  const seed = illustration?.seed ?? pair ?? 'deck'
  const topRow = <DeckTopRow pair={pair} dueBadge={dueBadge} reserveTopRow={reserveTopRow} part={part} />
  const art = <DeckArt liveImage={liveImage} onImageError={() => setFailedSrc(trimmedImage ?? null)} illustration={illustration} seed={seed} part={part} size={size} />

  if (kind === 'folder') {
    return (
      <div
        data-slot="deck-cover"
        data-object=""
        data-tone="vocab"
        data-kind="folder"
        data-size={size}
        data-part={partOf(part, 'cv')}
        className={cn('scheme-paper relative flex min-w-0 flex-col text-pillar-vocab-foreground', SIZE[size], LIFT, className)}
      >
        <span aria-hidden="true" data-slot="deck-folder-tab" className="deck-folder-back absolute top-0 left-3 h-4 w-16 rounded-t-lg md:h-5 md:w-22" />
        <span aria-hidden="true" data-slot="deck-folder-back" className="deck-folder-back absolute inset-x-0.5 top-3 bottom-0.5 rounded-2xl md:top-4 md:rounded-3xl" />
        <span aria-hidden="true" data-slot="deck-folder-sheet" className="deck-folder-sheet absolute inset-x-3 top-4.5 bottom-2 rounded-xl md:top-6 md:rounded-2xl" />
        <div className={cn('deck-folder-front relative mt-6.5 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl p-2.5 md:mt-8.5 md:rounded-3xl md:p-4', FACE_TRANSITION)}>
          {topRow}
          <div className="relative flex min-h-0 flex-1 items-center justify-center pt-1">{art}</div>
        </div>
      </div>
    )
  }

  if (kind === 'curated') {
    return (
      <div
        data-slot="deck-cover"
        data-object=""
        data-tone="vocab"
        data-kind="curated"
        data-size={size}
        data-part={partOf(part, 'cv')}
        className={cn('scheme-paper relative flex min-w-0 flex-col pt-1.5 text-pillar-vocab-foreground', SIZE[size], LIFT, className)}
      >
        <span aria-hidden="true" className="deck-index-clip pointer-events-none absolute top-0 left-4.5 z-10 h-3 w-7 rounded-sm md:left-6 md:h-3.5 md:w-9" />
        <div className={cn('deck-index-surface-lg relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl p-2.5 md:rounded-3xl md:p-4', FACE_TRANSITION)}>
          <div className="pl-7 md:pl-9">{topRow}</div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center p-1.5 md:p-2">
            <div className="deck-index-stamp flex aspect-square h-full max-h-full max-w-full items-center justify-center overflow-hidden rounded-md p-1.5 md:p-2.5">
              {art}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      data-slot="deck-cover"
      data-object=""
      data-tone="vocab"
      data-kind="deck"
      data-size={size}
      data-part={partOf(part, 'cv')}
      className={cn('scheme-paper relative flex min-w-0 flex-col px-3.5 py-2.5 text-pillar-vocab-foreground md:px-4.5 md:py-3', SIZE[size], LIFT, className)}
    >
      <span aria-hidden="true" className="deck-fan-left pointer-events-none absolute inset-y-3 right-5 left-2 -translate-x-1 -rotate-8 rounded-2xl md:inset-y-3.5 md:right-6 md:left-2.5 md:rounded-3xl" />
      <span aria-hidden="true" className="deck-fan-right pointer-events-none absolute inset-y-3 right-2 left-5 translate-x-1 rotate-7 rounded-2xl md:inset-y-3.5 md:right-2.5 md:left-6 md:rounded-3xl" />
      <div className={cn('deck-fan-front relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl p-2.5 md:rounded-3xl md:p-3.5', FACE_TRANSITION)}>
        {topRow}
        <div className="relative flex min-h-0 flex-1 items-center justify-center pt-1">{art}</div>
      </div>
    </div>
  )
}

const THUMB_BOX = { sm: 'size-12', md: 'size-14', lg: 'size-16' } as const
const FOLDER_FRONT_MT = { sm: 'mt-3', md: 'mt-3.5', lg: 'mt-4' } as const
const CASCADE_TWO_MT = { sm: 'mt-1', md: 'mt-1.25', lg: 'mt-1.5' } as const
const CASCADE_THREE_MT = { sm: 'mt-2', md: 'mt-2.25', lg: 'mt-2.75' } as const

function resolveCascadeLayers(cardCount?: number): 1 | 2 | 3 {
  if (cardCount === 0) return 1
  if (cardCount !== undefined && cardCount < 50) return 2
  return 3
}

export function DeckCoverThumb({ kind = 'deck', cardCount, illustration, image, size = 'md', part, className }: { kind?: DeckCoverKind; cardCount?: number; illustration: { key?: number | null; seed: string }; image?: string; size?: 'sm' | 'md' | 'lg'; part?: string; className?: string }) {
  const trimmedImage = image?.trim() || undefined
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const liveImage = trimmedImage !== undefined && failedSrc !== trimmedImage ? trimmedImage : undefined
  const thumbArt =
    liveImage !== undefined ? (
      <img src={liveImage} alt="" onError={() => setFailedSrc(trimmedImage ?? null)} className="size-full object-cover" />
    ) : (
      <CoverIllustration illustrationKey={illustration.key} seed={illustration.seed} className="size-full" />
    )

  if (kind === 'folder') {
    return (
      <span
        data-slot="deck-cover-thumb"
        data-object=""
        data-kind="folder"
        data-size={size}
        data-part={part}
        aria-hidden="true"
        className={cn('scheme-paper relative inline-flex shrink-0 flex-col', THUMB_BOX[size], className)}
      >
        <span data-slot="deck-folder-tab" className="deck-folder-back absolute top-0 left-1 h-2.5 w-5.5 rounded-t-sm" />
        <span data-slot="deck-folder-back" className="deck-folder-back absolute inset-x-0.5 top-1.5 bottom-0.5 rounded-xl" />
        <span data-slot="deck-folder-sheet" className="deck-folder-sheet absolute inset-x-1.5 top-2.5 bottom-1.5 rounded-md" />
        <span className={cn('deck-folder-front relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl', FOLDER_FRONT_MT[size], liveImage === undefined ? (size === 'lg' ? 'p-1.5' : 'p-1') : 'p-0')}>
          {thumbArt}
        </span>
      </span>
    )
  }

  if (kind === 'curated') {
    return (
      <span
        data-slot="deck-cover-thumb"
        data-object=""
        data-kind="curated"
        data-size={size}
        data-part={part}
        aria-hidden="true"
        className={cn('scheme-paper relative inline-flex shrink-0 flex-col pt-1', THUMB_BOX[size], className)}
      >
        <span className={cn('deck-index-clip absolute top-0 z-10 h-2 w-3.5 rounded-xs', size === 'lg' ? 'left-2.5' : 'left-2')} />
        <span className="deck-index-surface relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl pt-1.5">
          <span className={cn('deck-index-stamp flex items-center justify-center overflow-hidden rounded-xs', size === 'sm' ? 'size-7' : size === 'md' ? 'size-8.5' : 'size-9.5', liveImage === undefined ? 'p-0.5' : 'p-0')}>
            {thumbArt}
          </span>
        </span>
      </span>
    )
  }

  const layers = resolveCascadeLayers(cardCount)
  return (
    <span
      data-slot="deck-cover-thumb"
      data-object=""
      data-kind="deck"
      data-layers={layers}
      data-size={size}
      data-part={part}
      aria-hidden="true"
      className={cn('scheme-paper relative inline-flex shrink-0 flex-col', THUMB_BOX[size], className)}
    >
      {layers >= 3 ? <span className="deck-cascade-far absolute inset-x-2 top-0 bottom-3 rounded-xl" /> : null}
      {layers >= 2 ? <span className={cn('deck-cascade-near absolute inset-x-1 bottom-1.5 rounded-xl', layers === 3 ? 'top-1.25' : 'top-0')} /> : null}
      <span
        className={cn(
          'deck-cascade-face relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl',
          layers === 3 ? CASCADE_THREE_MT[size] : layers === 2 ? CASCADE_TWO_MT[size] : 'mt-0',
          liveImage === undefined ? (size === 'lg' ? 'p-1.5' : 'p-1') : 'p-0',
        )}
      >
        {thumbArt}
      </span>
    </span>
  )
}

export function DeckCoverCaption({
  name,
  summary,
  status,
  summaryId,
  learnedLabel,
  learnedPercent,
  inProgressPercent,
  part,
  className,
  textClassName,
}: {
  name: string
  summary: ReactNode
  status?: string
  summaryId?: string
  learnedLabel?: string
  learnedPercent: number
  inProgressPercent?: number
  part?: string
  className?: string
  textClassName?: string
}) {
  return (
    <div data-slot="deck-cover-caption" className={cn('flex min-w-0 flex-col', className)}>
      <p data-part={partOf(part, 'cv-t')} className={cn('mt-4.5 truncate type-item md:mt-6', textClassName)}>{name}</p>
      <p id={summaryId} data-part={partOf(part, 'cv-s')} className={cn('mt-1 truncate text-muted-foreground type-meta', textClassName)}>
        {summary}
        {status === undefined ? null : <span className="text-foreground">{`, ${status}`}</span>}
      </p>
      {learnedLabel === undefined ? null : (
        <Progress data-part={partOf(part, 'cv-m')} value={clampPercent(learnedPercent)} secondaryValue={inProgressPercent === undefined ? undefined : clampPercent(inProgressPercent)} size="sm" aria-label={learnedLabel} className="mt-2 gap-1.5">
          <span className="w-full text-muted-foreground type-meta">{learnedLabel}</span>
        </Progress>
      )}
    </div>
  )
}

export const DECK_TILE_SURFACE =
  'flex h-full min-w-0 items-center gap-3.5 rounded-3xl border border-border bg-surface-raised p-3.5 shadow-card-rest transition duration-200 ease-out hover:border-ring/30 hover:shadow-card-hover motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none'
