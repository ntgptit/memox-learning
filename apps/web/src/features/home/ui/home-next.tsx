import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { attemptProgress } from '@/features/exams'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { useT } from '@/shared/hooks/use-t'
import { AppLink } from '@/shared/ui'
import { cn } from '@/shared/lib/utils'

import { clampSlide, keySlideStep, settledSlide } from '../domain/next-carousel'
import type { HomeDeckWork, HomeNext } from '../domain/home-plan'
import { HomeNextDecks } from './home-next-decks'
import { HomeNextObject } from './home-next-object'
import type { HomeSlide } from './home-view-types'

type Translate = ReturnType<typeof useT>

function slideWords(next: HomeNext, t: Translate): { title: string; lead: string; bar: { value: number; label: string } | null } {
  switch (next.kind) {
    case 'exam': {
      const { attempt } = next
      const scope = attempt.mode === 'mock' ? (attempt.skill === null ? 'full' : 'part') : 'practice'
      const { answered, total, percent } = attemptProgress(attempt.answeredCount, attempt.questionCount)
      const label = attempt.skill === null ? t('home.next.exam.bar', { answered, total }) : t('home.next.exam.barSkill', { answered, total, skill: t(`exam.skill.${attempt.skill}`) })
      return { title: t('home.next.exam.title', { title: attempt.examTitle }), lead: t('home.next.exam.lead', { scope }), bar: { value: percent, label } }
    }
    case 'resume': {
      const { session } = next
      const value = session.totalCards === 0 ? 0 : (100 * session.doneCards) / session.totalCards
      return {
        title: t('home.next.resume.title', { deck: session.deckName ?? t('deck.root.name') }),
        lead: t('home.next.resume.lead'),
        bar: { value, label: t('home.next.resume.bar', { game: t(`study.step.${session.step as 'review'}`), done: session.doneCards, total: session.totalCards }) },
      }
    }
    case 'assignment':
      return { title: t('home.next.assignment.title', { title: next.assignment.examTitle }), lead: t('home.next.assignment.lead', { className: next.assignment.className }), bar: null }
    case 'review':
      return { title: t('home.next.review.title', { count: next.count, decks: next.deckCount }), lead: t('home.next.review.lead'), bar: null }
    case 'learn':
      return { title: t('home.next.learn.title', { count: next.count, decks: next.deckCount }), lead: t('home.next.learn.lead'), bar: null }
    case 'start':
      return { title: t('home.next.start.title'), lead: t('home.next.start.body'), bar: null }
  }
}

const WORDS_3D = 'hero-slide-3d-words'
const OBJECT_3D = 'hero-slide-3d-obj'

function listedDecks(next: HomeNext): { kind: 'review' | 'learn'; decks: HomeDeckWork[] } | null {
  if (next.kind !== 'review' && next.kind !== 'learn') return null
  return next.decks.length === 0 ? null : { kind: next.kind, decks: next.decks }
}

function titleNamesData(next: HomeNext): boolean {
  return next.kind === 'exam' || next.kind === 'assignment' || (next.kind === 'resume' && next.session.deckName !== null)
}

export function HomeNextBlock({ slides }: { slides: HomeSlide[] }) {
  const t = useT()
  const isMobile = useIsMobile()
  const [index, setIndex] = useState(0)
  const drag = useRef<{ x: number; time: number } | null>(null)
  const current = clampSlide(index, slides.length)
  const count = slides.length
  const following = slides[current + 1]
  const show = (next: number) => {
    if (next === current) return
    setIndex(next)
  }
  const go = (step: number) => show(clampSlide(current + step, count))
  const direction = () => (typeof document !== 'undefined' && document.dir === 'rtl' ? 'rtl' : 'ltr')

  const onKeyDown = (event: KeyboardEvent) => {
    const step = keySlideStep(event.key, direction())
    if (step === 0 || count < 2) return
    event.preventDefault()
    go(step)
  }
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: event.clientX, time: event.timeStamp }
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current
    drag.current = null
    if (start === null || count < 2) return
    const offset = event.clientX - start.x
    const seconds = Math.max(0.001, (event.timeStamp - start.time) / 1000)
    show(settledSlide({ index: current, count, offset, velocity: offset / seconds, width: event.currentTarget.clientWidth, direction: direction() }))
  }

  const anyBar = slides.some((slide) => slideWords(slide.next, t).bar !== null)
  const actionLabels = [...new Set(slides.map((slide) => t(`home.next.${slide.next.kind}.action`)))]
  const followingLabel = following === undefined ? t('home.next.slides.next') : t('home.next.following', { what: t(following.what) })
  const controls = (part: (name: string) => string | undefined) =>
    count > 1 ? (
      <div data-part={part('cta/cl/ctl')} className="ml-auto flex shrink-0 items-center gap-1 md:ml-0 md:min-w-0 md:shrink md:gap-3">
        <Button data-part={part('cta/cl/ctl/rbtn')} variant="outline" size={isMobile ? 'icon' : 'icon-sm'} aria-label={t('home.next.slides.previous')} disabled={current === 0} onClick={() => go(-1)}>
          <ChevronLeftIcon aria-hidden="true" />
        </Button>
        <span aria-hidden="true" data-part={part('cta/cl/ctl/dots')} className="flex items-center gap-1 md:gap-1.5">
          {slides.map((slide, dot) => (
            <span key={`${slide.next.kind}-${dot}`} className={cn('h-1.5 rounded-full md:h-2', dot === current ? 'w-4 bg-rail-fill md:w-6' : 'w-1.5 bg-rail md:w-2')} />
          ))}
        </span>
        <Button data-part={part('cta/cl/ctl/btn')} variant="outline" className="hidden min-w-0 shrink md:inline-flex" disabled={following === undefined} onClick={() => go(1)}>
          <span className="min-w-0 truncate">{followingLabel}</span>
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
        <Button data-part={part('cta/cl/ctl/span/rbtn')} variant="outline" size="icon" className="md:hidden" aria-label={t('home.next.slides.next')} disabled={following === undefined} onClick={() => go(1)}>
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </div>
    ) : null

  return (
    <div className="relative">
      <section aria-roledescription={t('home.next.slides.role')} aria-label={t('home.next.slides.name')} onKeyDown={onKeyDown}>
        <div data-part="band/hero2" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (drag.current = null)} className="grid grid-cols-1 touch-pan-y select-none">
          {slides.map((slide, slideIndex) => {
            const words = slideWords(slide.next, t)
            const active = slideIndex === current
            const part = (name: string) => (active ? `band/hero2/${name}` : undefined)
            const label = t(`home.next.${slide.next.kind}.action`)
            const at = slideIndex < current ? 'before' : slideIndex > current ? 'after' : 'current'
            const listed = listedDecks(slide.next)
            const scaledDesktop = slide.next.kind === 'exam' || slide.next.kind === 'assignment' || slide.next.kind === 'start'
            return (
              <div
                key={`${slide.next.kind}-${slideIndex}`}
                role="group"
                aria-roledescription={t('home.next.slide.role')}
                aria-label={t('home.next.slide.label', { n: slideIndex + 1, total: count })}
                aria-hidden={!active}
                inert={!active}
                data-at={at}
                className={cn('col-start-1 row-start-1 grid gap-8 transition-all duration-300 ease-out xl:flex xl:items-center xl:gap-12 large-type:xl:gap-6', active ? null : 'invisible opacity-0')}
              >
                <div data-part={part('obj')} className={cn('relative hidden h-60 w-96 large-type:w-88 shrink-0 items-center justify-center xl:order-2 xl:flex', OBJECT_3D)}>
                  <span aria-hidden="true" className="absolute -inset-12 bg-spotlight" />
                  <div className={cn('relative', scaledDesktop && 'zoom-hero-desk')}>
                    <HomeNextObject next={slide.next} interactive active={active} />
                  </div>
                </div>
                <div data-part={part('txt')} className={cn('flex min-w-0 flex-col gap-2.5 large-type:max-xl:gap-1 self-stretch md:gap-3 xl:order-1 xl:flex-1', count === 1 ? 'xl:self-center' : 'xl:pt-0 xl:pb-1')}>
                  {count > 1 ? (
                    <p
                      data-part={part('txt/meta')}
                      data-slide-anchor="meta"
                      className={cn(
                        'block w-fit max-w-full truncate rounded-full border border-border bg-card px-3 py-1 text-muted-foreground type-label large-type:max-md:rounded-2xl large-type:max-md:text-balance large-type:max-md:whitespace-normal',
                        WORDS_3D,
                      )}
                    >
                      {t('home.next.position', { n: slideIndex + 1, total: count, what: t(slide.what) })}
                    </p>
                  ) : null}
                  <div className="grid grid-cols-fill-content gap-x-3 gap-y-2 large-type:max-xl:gap-y-1 md:grid-rows-content-fill md:gap-x-6 md:gap-y-3 lg:gap-x-8 xl:grid-cols-1 xl:gap-y-2.5">
                    <h1 data-part={part('txt/h1')} data-slide-anchor="title" data-free-name={titleNamesData(slide.next) ? '' : undefined} className={cn('line-clamp-4 min-w-0 self-center text-balance type-display large-type:max-md:col-span-2 md:line-clamp-3 md:self-auto xl:line-clamp-2', WORDS_3D)}>{words.title}</h1>
                    <p data-part={part('txt/lead')} className={cn('col-span-2 row-start-2 line-clamp-2 min-w-0 text-muted-foreground type-lead large-type:max-md:line-clamp-3 md:col-span-1', WORDS_3D)}>{words.lead}</p>
                    <div className={cn('col-start-2 row-start-1 flex h-24 w-34 items-center justify-center large-type:max-md:hidden md:hidden', OBJECT_3D)}>
                      <HomeNextObject next={slide.next} compact />
                    </div>
                    <div data-part={part('txt/obj')} aria-hidden="true" className={cn('col-start-2 row-span-2 row-start-1 hidden h-28 w-42 items-center justify-center md:flex lg:h-44 lg:w-68 large-type:lg:h-28 large-type:lg:w-42 xl:hidden', OBJECT_3D)}>
                      <div className="flex w-full justify-center zoom-compact-wide lg:zoom-compact-upright large-type:lg:zoom-compact-wide">
                        <HomeNextObject next={slide.next} />
                      </div>
                    </div>
                  </div>
                  <div className={cn('flex flex-col gap-2.5 large-type:max-xl:gap-1 md:gap-3', count > 1 && 'mt-auto')}>
                    {words.bar === null ? (
                      listed !== null ? (
                        <div data-part={part('txt/decks')} className={WORDS_3D}>
                          <HomeNextDecks kind={listed.kind} decks={listed.decks} />
                        </div>
                      ) : anyBar ? (
                        <div aria-hidden="true" data-slide-anchor="bar" className="invisible flex max-w-md flex-col gap-2">
                          <Progress value={0} />
                          <p className="type-meta">{'\u00a0'}</p>
                        </div>
                      ) : null
                    ) : (
                      <div data-slide-anchor="bar" className={cn('flex max-w-md flex-col gap-2', WORDS_3D)}>
                        <Progress data-part={part('txt/bar')} value={Math.round(words.bar.value)} aria-label={words.bar.label} />
                        <p data-part={part('txt/meta-2')} className="line-clamp-1 text-muted-foreground type-meta">{words.bar.label}</p>
                      </div>
                    )}
                    <div className="mt-1 large-type:max-xl:mt-0 flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-3">
                      <AppLink {...slide.link} data-part={part('cta/cl/btn')} data-slide-anchor="action" className={buttonVariants({ size: 'lg', className: 'flex-1 md:w-fit md:flex-none' })}>
                        <span className="grid justify-items-center">
                          {actionLabels.map((each) => (
                            <span
                              key={each}
                              data-slot="slide-action-label"
                              data-part={each === label ? part('cta/cl/btn/span') : undefined}
                              aria-hidden={each === label ? undefined : true}
                              className={cn('col-start-1 row-start-1', each === label ? null : 'invisible')}
                            >
                              {each}
                            </span>
                          ))}
                        </span>
                        <ChevronRightIcon data-icon="inline-end" aria-hidden="true" className="max-md:hidden" />
                      </AppLink>
                      {controls(part)}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
