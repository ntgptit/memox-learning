import { Progress } from '@/components/ui/progress'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'

import { StoryMotif } from './story-motif'

export type StoryBookSize = 'm' | 'l' | 's'

const SIZE: Readonly<Record<StoryBookSize, string>> = {
  m: 'h-42 w-30 md:h-56 md:w-40',
  l: 'h-52.5 w-37.5 md:h-84 md:w-60',
  s: 'h-15.5 w-11.5',
}
const PAPER: Readonly<Record<StoryBookSize, string>> = {
  m: 'rounded-l-sm rounded-r-2xl pt-3 pr-2.5 pb-3 pl-4 shadow-book md:pt-4 md:pr-3.5 md:pb-4 md:pl-5',
  l: 'rounded-l-sm rounded-r-2xl pt-4 pr-4 pb-4 pl-5 shadow-book',
  s: 'rounded-l-xs rounded-r-md shadow-book-sm',
}
const COVER_FRAME: Readonly<Record<StoryBookSize, string>> = {
  m: 'rounded-l-sm rounded-r-2xl shadow-book',
  l: 'rounded-l-sm rounded-r-2xl shadow-book',
  s: 'rounded-l-xs rounded-r-md shadow-book-sm',
}
const LIFT: Readonly<Record<StoryBookSize, string>> = {
  m: 'transition duration-200 ease-out lift:shadow-book-lift motion-safe:lift:-translate-y-1 motion-safe:lift:-rotate-1 motion-safe:press:translate-y-0 motion-safe:press:rotate-0 motion-reduce:transition-none',
  l: 'transition duration-200 ease-out lift:shadow-book-lift motion-safe:lift:-translate-y-1 motion-safe:lift:-rotate-1 motion-safe:press:translate-y-0 motion-safe:press:rotate-0 motion-reduce:transition-none',
  s: '',
}
const TITLE: Readonly<Record<StoryBookSize, string>> = { m: 'type-object-title', l: 'type-object-word', s: '' }
const PICTURE: Readonly<Record<StoryBookSize, string>> = {
  m: 'right-2 bottom-2 h-2/5 w-3/5',
  l: 'right-2.5 bottom-2.5 h-2/5 w-3/5',
  s: 'right-0.75 bottom-1 h-2/3 w-4/5',
}
const MOTIF: Readonly<Record<StoryBookSize, string>> = {
  m: 'right-2.5 bottom-2.5 size-14 md:size-18',
  l: 'right-3.5 bottom-3.5 size-20 md:size-26',
  s: 'right-1 bottom-1 size-6',
}

export interface StoryBookProps {
  title: string
  titleLang: string
  level: string
  image?: string
  imageStyle?: 'cover' | 'inset'
  illustration?: { key?: number | null; seed: string }
  size?: StoryBookSize
  decorative?: boolean
  className?: string
}

export function StoryBook({ title, titleLang, level, image, imageStyle = 'cover', illustration, size = 'm', decorative = false, className }: StoryBookProps) {
  const small = size === 's'
  const hidden = small || decorative
  const fullCover = image !== undefined && imageStyle === 'cover'
  const hasLevel = level.trim() !== ''
  return (
    <div
      data-slot="story-book"
      data-object=""
      data-size={size}
      data-tone="story"
      role={hidden ? undefined : 'img'}
      aria-label={hidden ? undefined : title}
      aria-hidden={hidden ? true : undefined}
      className={cn('relative shrink-0 overflow-hidden bg-story-cover text-book-ink', SIZE[size], fullCover ? COVER_FRAME[size] : PAPER[size], LIFT[size], className)}
    >
      {fullCover ? (
        <>
          <img src={image} alt="" decoding="async" fetchPriority={size === 'l' ? 'high' : undefined} className="absolute inset-0 size-full object-cover" />
          {!small && hasLevel ? (
            <div className="absolute inset-x-2 top-2 flex">
              <span
                data-chip=""
                className="inline-flex min-h-6 w-fit max-w-full items-center truncate rounded-full bg-book-cover-bottom/85 px-2 py-0.5 text-book-ink ring-1 ring-inset ring-book-chip-edge backdrop-blur-sm type-label"
              >
                {level}
              </span>
            </div>
          ) : null}
        </>
      ) : (
        <>
          {image !== undefined ? (
            <img src={image} alt="" className={cn('absolute object-contain object-right-bottom', PICTURE[size])} />
          ) : (
            <StoryMotif illustrationKey={illustration?.key} seed={illustration?.seed ?? title} className={cn('absolute', MOTIF[size])} />
          )}
          {small ? null : (
            <>
              {hasLevel ? (
                <span
                  data-chip=""
                  className="relative inline-flex min-h-6 w-fit max-w-full items-center rounded-full bg-book-chip px-1.5 py-0.5 text-balance text-book-ink ring-1 ring-inset ring-book-chip-edge type-label"
                >
                  {level}
                </span>
              ) : null}
              <p lang={titleLang} className={cn('relative break-keep', hasLevel ? 'mt-2.5 line-clamp-2 md:line-clamp-3' : 'line-clamp-3', TITLE[size])}>
                {title}
              </p>
            </>
          )}
        </>
      )}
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
      <p lang={titleLang === '' ? undefined : titleLang} className={cn('mt-2 line-clamp-2 min-h-2-lines type-item md:mt-3', titleLang !== undefined && titleLang !== '' && 'break-keep')}>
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
