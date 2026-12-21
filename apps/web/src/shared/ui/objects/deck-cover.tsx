import type { ReactNode } from 'react'

import { Progress } from '@/components/ui/progress'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'

import { AuroraArtwork } from '../illustration/aurora-artwork'

const STACK = 'deck-stack-vocab'
const LIFT = 'transition duration-200 ease-out lift:deck-stack-lifted motion-safe:lift:-translate-y-1 motion-safe:press:translate-y-0 motion-reduce:transition-none'

export type DeckCoverSize = 'tile' | 'hero'

const SIZE: Readonly<Record<DeckCoverSize, string>> = {
  tile: '@container h-27 md:h-48 large-type:h-36 large-type:md:h-55',
  hero: '@container h-36 md:h-58',
}

export interface DeckCoverProps {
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

export function DeckCover({ pair, dueBadge, reserveTopRow = false, image, illustration, size = 'tile', part, className }: DeckCoverProps) {
  const hasPair = pair !== undefined && pair !== ''
  const hasDue = dueBadge !== undefined && dueBadge !== ''
  const showTopRow = hasPair || hasDue || reserveTopRow
  const seed = illustration?.seed ?? pair ?? 'deck'
  return (
    <div
      data-slot="deck-cover"
      data-object=""
      data-tone="vocab"
      data-size={size}
      data-part={partOf(part, 'cv')}
      className={cn(
        'relative flex min-w-0 flex-col overflow-hidden rounded-3xl p-3 text-obsidian-ink md:rounded-box md:p-4',
        SIZE[size],
        STACK,
        LIFT,
        className,
      )}
    >
      {image !== undefined ? (
        <img data-part={partOf(part, 'cv/co')} src={image} alt="" className="absolute inset-0 size-full object-contain p-3 md:p-4" />
      ) : (
        <AuroraArtwork illustrationKey={illustration?.key} seed={seed} part={partOf(part, 'cv/co')} className="absolute inset-0 size-full" />
      )}
      {showTopRow ? (
        <div data-slot="deck-cover-top" className="relative flex min-h-6 items-center justify-between gap-2 md:min-h-6.5">
          {hasPair ? (
            <span
              data-chip=""
              data-part={partOf(part, 'cv/pr')}
              className="inline-flex min-h-6 items-center rounded-full bg-obsidian-base/75 px-2.5 text-obsidian-ink ring-1 ring-inset ring-obsidian-rim backdrop-blur-sm type-label md:min-h-6.5"
            >
              {pair}
            </span>
          ) : null}
          {hasDue ? (
            <span
              data-chip=""
              data-part={partOf(part, 'cv/due')}
              className="inline-flex min-h-6 shrink-0 items-center gap-1.5 rounded-full bg-obsidian-base/75 px-2.5 text-obsidian-ink ring-1 ring-inset ring-obsidian-rim backdrop-blur-sm type-label md:min-h-6.5"
            >
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-rail-fill" />
              {dueBadge}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

const THUMB_SIZE = {
  md: 'size-14 rounded-2xl',
  lg: 'size-16 rounded-2xl',
} as const

export function DeckCoverThumb({
  illustration,
  image,
  size = 'md',
  part,
  className,
}: {
  illustration: { key?: number | null; seed: string }
  image?: string
  size?: 'md' | 'lg'
  part?: string
  className?: string
}) {
  return (
    <span
      data-slot="deck-cover-thumb"
      data-object=""
      data-size={size}
      data-part={part}
      aria-hidden="true"
      className={cn('relative grid shrink-0 place-items-center overflow-hidden bg-obsidian-base shadow-xs ring-1 ring-inset ring-obsidian-edge', THUMB_SIZE[size], className)}
    >
      {image !== undefined ? (
        <img src={image} alt="" className="size-full object-cover" />
      ) : (
        <AuroraArtwork illustrationKey={illustration.key} seed={illustration.seed} className="size-full" />
      )}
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
}) {
  return (
    <div data-slot="deck-cover-caption" className={cn('flex min-w-0 flex-col', className)}>
      <p data-part={partOf(part, 'cv-t')} className="mt-4.5 truncate type-item md:mt-6">{name}</p>
      <p id={summaryId} data-part={partOf(part, 'cv-s')} className="mt-1 truncate text-muted-foreground type-meta">
        {summary}
        {status === undefined ? null : <span className="text-foreground">{`, ${status}`}</span>}
      </p>
      {learnedLabel === undefined ? null : (
        <Progress
          data-part={partOf(part, 'cv-m')}
          value={clampPercent(learnedPercent)}
          secondaryValue={inProgressPercent === undefined ? undefined : clampPercent(inProgressPercent)}
          size="sm"
          aria-label={learnedLabel}
          className="mt-2 gap-1.5"
        >
          <span className="w-full text-muted-foreground type-meta">{learnedLabel}</span>
        </Progress>
      )}
    </div>
  )
}

export const DECK_TILE_GRID = 'grid grid-cols-1 gap-2 sm:grid-cols-2 md:gap-4 lg:grid-cols-3'

export const DECK_TILE_SURFACE =
  'flex h-full min-w-0 items-center gap-3.5 rounded-3xl border border-border bg-surface-raised p-3.5 shadow-card-rest transition duration-200 ease-out hover:border-ring/30 hover:shadow-card-hover motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none'
