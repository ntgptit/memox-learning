import { useState, type ReactNode } from 'react'

import { Progress } from '@/components/ui/progress'
import { isIllustrationKey, stableHash } from '@/shared/lib/illustration-key'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'

import { CoverIllustration } from '../illustration/cover-illustration'

import { StoryBindingFace } from './story-book-bindings'

export type StoryBookSize = 'm' | 'l' | 's'
export type StoryBookKind = 'story' | 'book'
export type StoryBookTier = 'beginner' | 'intermediate' | 'advanced' | 'topik' | 'default'
export type StoryBookBinding = 'tome' | 'paperback' | 'journal' | 'stab' | 'obi' | 'slipcase'

const BINDINGS: readonly StoryBookBinding[] = ['tome', 'paperback', 'journal', 'stab', 'obi', 'slipcase']
const SIZE: Readonly<Record<StoryBookSize, string>> = { m: 'h-42 w-30 md:h-56 md:w-40', l: 'h-52.5 w-37.5 md:h-84 md:w-60', s: 'h-15.5 w-11.5' }
const RADIUS: Readonly<Record<StoryBookSize, string>> = { m: 'rounded-l-sm rounded-r-2xl', l: 'rounded-l-sm rounded-r-2xl', s: 'rounded-l-xs rounded-r-md' }
const LIFT: Readonly<Record<StoryBookSize, string>> = {
  m: 'transition duration-200 ease-out lift:shadow-book-lift motion-safe:lift:-translate-y-1 motion-safe:lift:-rotate-1 motion-safe:press:translate-y-0 motion-safe:press:rotate-0 motion-reduce:transition-none',
  l: 'transition duration-200 ease-out lift:shadow-book-lift motion-safe:lift:-translate-y-1 motion-safe:lift:-rotate-1 motion-safe:press:translate-y-0 motion-safe:press:rotate-0 motion-reduce:transition-none',
  s: '',
}
const TITLE: Readonly<Record<StoryBookSize, string>> = { m: 'type-object-title', l: 'type-object-word', s: '' }
const TIER_CLASS: Readonly<Record<StoryBookTier, string>> = {
  beginner: 'book-tier-beginner',
  intermediate: 'book-tier-intermediate',
  advanced: 'book-tier-advanced',
  topik: 'book-tier-topik',
  default: 'book-tier-default',
}
const TIER_RIBS: Readonly<Record<StoryBookTier, readonly [number, number]>> = {
  beginner: [1, 1],
  intermediate: [2, 1],
  advanced: [3, 2],
  topik: [2, 2],
  default: [1, 1],
}
const TIER_DOTS: Readonly<Record<StoryBookTier, number>> = { beginner: 1, intermediate: 2, advanced: 3, topik: 0, default: 0 }
const BINDING_SURFACE: Readonly<Record<StoryBookBinding, { full: string; sm: string }>> = {
  tome: { full: 'book-bind-tome', sm: 'book-bind-tome-sm' },
  paperback: { full: 'book-bind-paperback', sm: 'book-bind-paperback-sm' },
  journal: { full: 'book-bind-journal', sm: 'book-bind-journal-sm' },
  stab: { full: 'book-bind-stab', sm: 'book-bind-stab-sm' },
  obi: { full: 'book-bind-obi', sm: 'book-bind-obi-sm' },
  slipcase: { full: '', sm: '' },
}

function normalizeTierText(raw: string): string {
  return raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[đĐ]/g, 'd').toLowerCase()
}

function matchBookTier(raw: string): StoryBookTier | null {
  const normalized = normalizeTierText(raw)
  if (normalized.trim() === '') return null
  if (/\btopik(?:\s*(?:i{1,2}|[12]))?\b|\bluyen\s*thi\b/.test(normalized)) return 'topik'
  if (/\bcao\s*cap\b|\badvanced\b|\bc[12]\b|고급/.test(normalized)) return 'advanced'
  if (/\btrung\s*cap\b|\bintermediate\b|\bb[12]\b|중급/.test(normalized)) return 'intermediate'
  if (/\bso\s*cap\b|\bbeginner\b|\bnhap\s*mon\b|\ba[12]\b|초급/.test(normalized)) return 'beginner'
  return null
}

function resolveBookTier(level: string, title = ''): StoryBookTier {
  return matchBookTier(level) ?? matchBookTier(title) ?? 'default'
}

function resolveStoryBinding(seed: string): StoryBookBinding {
  return BINDINGS[stableHash(seed) % BINDINGS.length] ?? 'paperback'
}

export interface StoryBookProps {
  title: string
  titleLang: string
  level: string
  hideLevelChip?: boolean
  seriesLabel?: string
  kind?: StoryBookKind
  binding?: StoryBookBinding
  image?: string
  imageStyle?: 'cover' | 'inset'
  illustration?: { key?: number | null; seed: string }
  size?: StoryBookSize
  decorative?: boolean
  className?: string
}

function EduBookFace({
  title,
  titleLang,
  level,
  hideLevelChip,
  seriesLabel,
  tier,
  size,
  customArt,
}: {
  title: string
  titleLang: string
  level: string
  hideLevelChip: boolean
  seriesLabel?: string
  tier: StoryBookTier
  size: StoryBookSize
  customArt: ReactNode | null
}) {
  const small = size === 's'
  const showChip = !small && !hideLevelChip && level.trim() !== ''
  const [topRibs, bottomRibs] = TIER_RIBS[tier]
  const filledDots = TIER_DOTS[tier]
  const footText = seriesLabel?.trim() || (tier === 'topik' ? 'TOPIK' : '')
  return (
    <div className="flex size-full overflow-hidden rounded-inherit">
      <div aria-hidden="true" className={cn('book-edu-spine flex shrink-0 flex-col justify-between', small ? 'py-1.5 px-0.5' : 'py-3 px-1')}>
        <span className="flex flex-col gap-1">
          {Array.from({ length: topRibs }, (_, index) => (
            <i key={index} className="book-edu-rib block h-0.5 rounded-xs" />
          ))}
        </span>
        <span className="flex flex-col gap-1">
          {Array.from({ length: bottomRibs }, (_, index) => (
            <i key={index} className="book-edu-rib block h-0.5 rounded-xs" />
          ))}
        </span>
      </div>
      <div className={cn('relative flex min-w-0 flex-1 flex-col', small ? 'p-1' : size === 'l' ? 'p-3 md:p-4' : 'p-2 md:p-3')}>
        {tier === 'advanced' && !small ? <span aria-hidden="true" className="book-edu-frame pointer-events-none absolute inset-1.5 rounded-r-xl rounded-l-xs" /> : null}
        {!small ? <span aria-hidden="true" className="book-edu-ribbon pointer-events-none absolute top-0 right-1.5 md:right-2.5" /> : null}
        {small ? (
          customArt !== null ? (
            <div className="flex size-full items-center justify-center">{customArt}</div>
          ) : (
            <div aria-hidden="true" className="flex flex-col gap-1 pt-0.5">
              <i className="book-edu-dot-on block h-0.5 w-3 rounded-full opacity-55" />
              <i className="mt-0.5 block h-0.75 w-5.5 rounded-full bg-object-foreground/75" />
              <i className="block h-0.75 w-4 rounded-full bg-object-foreground/45" />
            </div>
          )
        ) : (
          <>
            {showChip ? (
              <div className="pr-2 md:pr-5">
                <span data-chip="" className="book-edu-pill relative inline-flex min-h-5 max-w-full items-center rounded-full px-1.5 py-0.5 type-book-meta md:min-h-6 md:px-2">
                  <span className="min-w-0 truncate">{level}</span>
                </span>
              </div>
            ) : null}
            <div aria-hidden="true" className={cn(showChip ? 'mt-2' : 'mt-1 pr-5 md:pr-6', 'shrink-0', tier === 'topik' ? 'book-edu-rule-double h-1' : 'book-edu-rule h-px')} />
            <p
              lang={titleLang === '' ? undefined : titleLang}
              className={cn(
                'relative mt-2 min-w-0 break-words break-keep text-object-foreground',
                !showChip && 'pr-5 md:pr-6',
                showChip ? 'line-clamp-2 md:line-clamp-3' : 'line-clamp-3',
                TITLE[size],
              )}
            >
              {title}
            </p>
            {customArt !== null ? <div className="mt-auto mb-1 flex h-1/3 w-full items-center justify-center overflow-hidden p-1">{customArt}</div> : null}
            <div aria-hidden="true" className="mt-auto flex min-w-0 items-center justify-between gap-2 border-t border-object-line pt-2">
              {filledDots > 0 ? (
                <span className="inline-flex shrink-0 gap-1">
                  {[1, 2, 3].map((step) => (
                    <i key={step} className={cn('size-1.5 rounded-full', step <= filledDots ? 'book-edu-dot-on' : 'book-edu-dot-off')} />
                  ))}
                </span>
              ) : null}
              {footText !== '' ? (
                <span className="book-edu-series min-w-0 truncate type-book-meta">{footText}</span>
              ) : (
                <i className="book-edu-dot-on block h-0.75 w-4 shrink-0 rounded-full opacity-55" />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function StoryBook({
  title,
  titleLang,
  level,
  hideLevelChip = false,
  seriesLabel,
  kind = 'story',
  binding,
  image,
  imageStyle = 'cover',
  illustration,
  size = 'm',
  decorative = false,
  className,
}: StoryBookProps) {
  const trimmedImage = image?.trim() || undefined
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const liveImage = trimmedImage !== undefined && failedSrc !== trimmedImage ? trimmedImage : undefined
  const small = size === 's'
  const hidden = small || decorative
  const fullCover = liveImage !== undefined && imageStyle === 'cover'
  const showLevelChip = !small && !hideLevelChip && level.trim() !== ''
  const isBook = kind === 'book'
  const tier = isBook ? resolveBookTier(level, title) : undefined
  const resolvedBinding = isBook ? undefined : (binding ?? resolveStoryBinding(illustration?.seed ?? title))
  const seed = illustration?.seed ?? title
  const explicitKey = isIllustrationKey(illustration?.key) ? illustration.key : undefined

  const customArt: ReactNode | null =
    liveImage !== undefined && imageStyle === 'inset' ? (
      <img src={liveImage} alt="" onError={() => setFailedSrc(liveImage)} className="size-full object-contain" />
    ) : explicitKey !== undefined ? (
      <CoverIllustration illustrationKey={explicitKey} seed={seed} className="size-full" />
    ) : null

  const surfaceClass = fullCover
    ? small
      ? 'bg-pillar-story shadow-book-sm'
      : 'bg-pillar-story shadow-book'
    : isBook
      ? cn(TIER_CLASS[tier!], small ? 'book-edu-surface-sm' : 'book-edu-surface')
      : small
        ? BINDING_SURFACE[resolvedBinding!].sm
        : BINDING_SURFACE[resolvedBinding!].full

  return (
    <div
      data-slot="story-book"
      data-object=""
      data-size={size}
      data-tone="story"
      data-kind={kind}
      data-tier={tier}
      data-binding={resolvedBinding}
      role={hidden ? undefined : 'img'}
      aria-label={hidden ? undefined : title}
      aria-hidden={hidden ? true : undefined}
      className={cn(
        'scheme-paper @container relative shrink-0 overflow-visible',
        (fullCover || isBook) && 'text-object-foreground',
        SIZE[size],
        RADIUS[size],
        LIFT[size],
        className,
      )}
    >
      <div data-slot="story-book-surface" className={cn('relative size-full rounded-inherit transition-shadow duration-200 motion-reduce:transition-none', surfaceClass)}>
        {fullCover ? (
          <div className="relative size-full overflow-hidden rounded-inherit">
            <img
              src={liveImage}
              alt=""
              decoding="async"
              fetchPriority={size === 'l' ? 'high' : undefined}
              onError={() => setFailedSrc(liveImage)}
              className="absolute inset-0 size-full object-cover"
            />
            <span aria-hidden="true" className="book-cover-spine-overlay pointer-events-none absolute inset-0 rounded-inherit" />
            {isBook && !small ? <span aria-hidden="true" className={cn(TIER_CLASS[tier!], 'book-edu-ribbon pointer-events-none absolute top-0 right-1.5 md:right-2.5')} /> : null}
            {showLevelChip ? (
              <div className={cn('absolute inset-x-2 top-2 flex', isBook && 'pr-3 md:pr-5')}>
                <span data-chip="" className="inline-flex min-h-5 w-fit max-w-full items-center rounded-full bg-object/90 px-2 py-0.5 text-object-foreground ring-1 ring-inset ring-object-edge backdrop-blur-sm type-book-meta md:min-h-6">
                  <span className="min-w-0 truncate">{level}</span>
                </span>
              </div>
            ) : null}
          </div>
        ) : isBook ? (
          <EduBookFace title={title} titleLang={titleLang} level={level} hideLevelChip={hideLevelChip} seriesLabel={seriesLabel} tier={tier!} size={size} customArt={customArt} />
        ) : (
          <StoryBindingFace title={title} titleLang={titleLang} level={level} hideLevelChip={hideLevelChip} binding={resolvedBinding!} size={size} customArt={customArt} />
        )}
      </div>
    </div>
  )
}

export function StoryBookCaption({
  title,
  titleLang,
  progressLabel,
  progressPercent,
  className,
}: {
  title: string
  titleLang?: string
  progressLabel: string
  progressPercent?: number
  className?: string
}) {
  return (
    <div data-slot="story-book-caption" className={cn('flex min-w-0 flex-col', className)}>
      <p lang={titleLang === '' ? undefined : titleLang} className={cn('mt-3 line-clamp-2 min-h-2-lines type-item md:mt-3.5', titleLang !== undefined && titleLang !== '' && 'break-keep')}>
        {title}
      </p>
      {progressPercent === undefined ? (
        <div className="mt-1 flex flex-wrap gap-2 type-meta">
          <p className="w-full truncate text-muted-foreground type-meta">{progressLabel}</p>
          <span data-slot="progress-track-room" aria-hidden="true" className="invisible h-1.5 w-full" />
        </div>
      ) : (
        <Progress value={clampPercent(progressPercent)} size="sm" tone="story" aria-label={progressLabel} className="mt-1 gap-2">
          <span className="w-full truncate text-muted-foreground type-meta">{progressLabel}</span>
        </Progress>
      )}
    </div>
  )
}
