import { createContext, use, useRef, type ComponentProps } from 'react'

import { Badge } from '@/components/ui/badge'
import { useFitText, type FitTextRange } from '@/shared/hooks/use-fit-text'

import { cn } from '@/shared/lib/utils'

export type StudyCardSize = 'hero' | 'stage' | 'laptop' | 'session' | 'game' | 'small' | 'compact'

const SIZE: Readonly<Record<StudyCardSize, string>> = {
  hero: 'h-49 w-77 md:h-82.5 md:w-120 large-type:h-auto large-type:min-h-49 large-type:md:h-auto large-type:md:min-h-82.5',
  stage: 'h-72 w-96 large-type:h-auto large-type:min-h-72 large-type:w-84',
  laptop: 'h-56 w-80 large-type:h-auto large-type:min-h-56 large-type:w-76',
  session: 'h-90 w-full md:h-100 large-type:h-auto large-type:min-h-90 large-type:md:h-auto large-type:md:min-h-100',
  game: 'h-60 w-full md:h-100 large-type:h-auto large-type:min-h-60 large-type:md:h-auto large-type:md:min-h-100',
  small: 'h-44 w-65 large-type:h-auto large-type:min-h-44',
  compact: 'h-20 w-28 large-type:h-auto large-type:min-h-20',
}
const RADIUS: Readonly<Record<StudyCardSize, string>> = {
  hero: 'rounded-4xl md:rounded-5xl',
  stage: 'rounded-5xl',
  laptop: 'rounded-4xl',
  session: 'rounded-4xl md:rounded-5xl',
  game: 'rounded-4xl md:rounded-5xl',
  small: 'rounded-3xl',
  compact: 'rounded-2xl',
}
const FACE: Readonly<Record<StudyCardSize, string>> = {
  hero: 'px-5.5 pt-5 pb-4 md:px-8.5 md:pt-7.5 md:pb-6',
  stage: 'px-6 pt-6 pb-5',
  laptop: 'px-5 pt-5 pb-4',
  session: 'px-5.5 pt-5 pb-4.5 md:px-8.5 md:pt-7.5 md:pb-6',
  game: 'px-5.5 pt-5 pb-4.5 md:px-8.5 md:pt-7.5 md:pb-6',
  small: 'px-5 pt-4.5 pb-3.5',
  compact: 'px-3 pt-4 pb-2',
}
const RULE: Readonly<Record<StudyCardSize, string>> = {
  hero: '-mx-5.5 mt-1.5 md:-mx-8.5 md:mt-2',
  stage: '-mx-6 mt-2',
  laptop: '-mx-5 mt-2',
  session: '-mx-5.5 mt-1.5 md:-mx-8.5 md:mt-2',
  game: '-mx-5.5 mt-1.5 md:-mx-8.5 md:mt-2',
  small: '-mx-5 mt-2',
  compact: 'hidden',
}
const HEADER: Readonly<Record<StudyCardSize, string>> = {
  hero: 'h-11',
  stage: 'h-11',
  laptop: 'h-11',
  session: 'h-11',
  game: 'h-11',
  small: 'h-8.5',
  compact: 'hidden',
}
const READING: Readonly<Record<StudyCardSize, string>> = {
  hero: 'mt-1.5 last:mb-auto type-body md:mt-2.5',
  stage: 'mt-2 last:mb-auto type-body',
  laptop: 'mt-1.5 text-center last:mb-auto type-meta',
  session: 'mt-1.5 last:mb-auto type-body md:mt-2.5',
  game: 'mt-1.5 last:mb-auto type-body md:mt-2.5',
  small: 'mt-1.5 last:mb-auto type-meta',
  compact: 'hidden',
}
const FOOTER: Readonly<Record<StudyCardSize, string>> = {
  hero: 'type-body',
  stage: 'type-body',
  laptop: 'justify-center text-center type-meta',
  session: 'type-body',
  game: 'type-body',
  small: 'type-meta',
  compact: 'hidden',
}
const BACK_HERO = {
  far: '-translate-x-2.5 translate-y-4 -rotate-5 md:-translate-x-4.5 md:translate-y-7 md:-rotate-6',
  near: 'translate-x-2 translate-y-2.5 rotate-3 md:translate-x-3.5 md:translate-y-4 md:rotate-3',
}
const BACK: Readonly<Record<StudyCardSize, { far: string; near: string }>> = {
  hero: BACK_HERO,
  stage: {
    far: '-translate-x-3 translate-y-4 -rotate-5',
    near: 'translate-x-2.5 translate-y-2.5 rotate-3',
  },
  laptop: {
    far: '-translate-x-2 translate-y-3 -rotate-4',
    near: 'translate-x-2 translate-y-2 rotate-3',
  },
  session: BACK_HERO,
  game: BACK_HERO,
  small: {
    far: '-translate-x-2.5 translate-y-4 -rotate-5',
    near: 'translate-x-2 translate-y-2.5 rotate-3',
  },
  compact: {
    far: '-translate-x-1.5 translate-y-2 -rotate-5',
    near: 'translate-x-1.5 translate-y-1 rotate-3',
  },
}
const FACE_MOTION = 'transition duration-200 ease-out lift:shadow-object-lift motion-safe:lift:-translate-y-1 press:shadow-object motion-safe:press:translate-y-0 motion-reduce:transition-none'
const WORD_FIT: Readonly<Record<StudyCardSize, FitTextRange>> = {
  hero: { phone: { max: 2.75, min: 1.75 }, desktop: { max: 7, min: 3 } },
  stage: { phone: { max: 2.75, min: 1.75 }, desktop: { max: 4.5, min: 2.25 } },
  laptop: { phone: { max: 2.5, min: 1.625 }, desktop: { max: 3.5, min: 2 } },
  session: { phone: { max: 4, min: 2 }, desktop: { max: 7.5, min: 3.5 } },
  game: { phone: { max: 3.25, min: 2 }, desktop: { max: 7.5, min: 3.5 } },
  small: { phone: { max: 2.875, min: 1.75 }, desktop: { max: 2.875, min: 1.75 } },
  compact: { phone: { max: 1.375, min: 1.125 }, desktop: { max: 1.375, min: 1.125 } },
}
const WORD: Readonly<Record<StudyCardSize, string>> = {
  hero: 'mt-2.5 first:mt-auto last:mb-auto type-card-word-hero md:mt-7',
  stage: 'mt-4 first:mt-auto last:mb-auto type-card-word-hero',
  laptop: 'mt-auto w-full text-center last:mb-auto type-card-word-small',
  session: 'mt-8 first:mt-auto last:mb-auto type-card-word-session md:mt-10',
  game: 'mt-6 first:mt-auto last:mb-auto type-card-word-session md:mt-10',
  small: 'mt-1.5 first:mt-auto last:mb-auto type-card-word-small',
  compact: 'my-auto w-full text-center type-object-word',
}

const RESERVE: Readonly<Record<StudyCardSize, string>> = {
  hero: 'pr-5 pb-9 pl-5 md:pt-2 md:pr-8 md:pb-17 md:pl-10',
  stage: 'pt-2 pr-4 pb-8 pl-4',
  laptop: 'pt-2 pr-4 pb-6 pl-4',
  session: 'pr-6 pb-9 pl-8 md:pt-2 md:pr-8 md:pb-17 md:pl-11',
  game: 'pr-6 pb-9 pl-8 md:pt-2 md:pr-8 md:pb-17 md:pl-11',
  small: 'pr-5 pb-9 pl-5',
  compact: 'pt-1 pr-3 pb-4 pl-3',
}

const StudyCardSizeContext = createContext<StudyCardSize>('hero')

export function StudyCard({
  size = 'hero',
  stacked = true,
  className,
  children,
  ...props
}: ComponentProps<'div'> & { size?: StudyCardSize; stacked?: boolean }) {
  const back = BACK[size]
  return (
    <div
      data-slot="study-card"
      data-object=""
      data-size={size}
      data-reserve={stacked ? 'stack' : undefined}
      className={cn('scheme-paper shrink-0', (size === 'session' || size === 'game') && 'w-full md:max-w-155', stacked && RESERVE[size], className)}
      {...props}
    >
      <div className={cn('relative flex', SIZE[size])}>
        {stacked ? (
          <>
            <div data-slot="study-card-back" aria-hidden="true" className={cn('absolute inset-0 bg-object-stack-back shadow-object-back', RADIUS[size], back.far)} />
            <div data-slot="study-card-back" aria-hidden="true" className={cn('absolute inset-0 bg-object-stack-front shadow-object-back', RADIUS[size], back.near)} />
          </>
        ) : null}
        <div
          data-slot="study-card-face"
          className={cn(
            'absolute inset-0 flex flex-col overflow-hidden border border-object-line border-t-object border-b-object-edge bg-object text-object-foreground shadow-object large-type:relative large-type:min-w-0 large-type:flex-1',
            FACE_MOTION,
            RADIUS[size],
            FACE[size],
          )}
        >
          {size === 'compact' ? <div aria-hidden="true" data-slot="study-card-rule" className="absolute inset-x-0 top-3 h-0.5 bg-primary/70" /> : null}
          <StudyCardSizeContext value={size}>
            <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
          </StudyCardSizeContext>
        </div>
      </div>
    </div>
  )
}

export function StudyCardHeader({ className, children, ...props }: ComponentProps<'div'>) {
  const size = use(StudyCardSizeContext)
  if (size === 'compact') return null
  return (
    <div className="flex shrink-0 flex-col">
      <div data-slot="study-card-header" className={cn('flex min-w-0 shrink-0 items-center justify-between gap-3', HEADER[size], className)} {...props}>
        {children}
      </div>
      <div aria-hidden="true" data-slot="study-card-rule" className={cn('h-0.5 shrink-0 bg-primary/70', RULE[size])} />
    </div>
  )
}

export function StudyCardWord({ lang, offsetPx = 0, className, children, ...props }: ComponentProps<'p'> & { lang: string; offsetPx?: number }) {
  const size = use(StudyCardSizeContext)
  const ref = useRef<HTMLParagraphElement>(null)
  useFitText(ref, WORD_FIT[size], offsetPx, typeof children === 'string' ? children : '')
  return (
    <p ref={ref} data-slot="study-card-word" lang={lang} className={cn('overflow-x-clip text-ellipsis whitespace-nowrap break-keep', WORD[size], className)} {...props}>
      {children}
    </p>
  )
}

export function StudyCardDeck({ children }: { children: string }) {
  return (
    <Badge variant="vocab" title={children} className="min-w-0 shrink">
      <span className="truncate">{children}</span>
    </Badge>
  )
}

export function StudyCardReading({ className, ...props }: ComponentProps<'p'>) {
  const size = use(StudyCardSizeContext)
  if (size === 'compact') return null
  return <p data-slot="study-card-reading" className={cn('truncate text-object-muted-foreground italic', READING[size], className)} {...props} />
}

export function StudyCardFooter({ className, ...props }: ComponentProps<'div'>) {
  const size = use(StudyCardSizeContext)
  if (size === 'compact') return null
  return (
    <div data-slot="study-card-footer" className={cn('mt-auto flex min-w-0 items-center justify-between gap-3 *:min-w-0', FOOTER[size], className)} {...props} />
  )
}
