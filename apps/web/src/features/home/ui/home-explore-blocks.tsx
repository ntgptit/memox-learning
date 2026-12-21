import { ChevronRightIcon, LibraryBigIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, MiniSheet, MiniTrophy } from '@/shared/ui'

import type { HomeCuratedState } from '../domain/home-blocks'
import type { HomeExamRow } from '../domain/home-exam-rows'
import type { HomeLink } from '../domain/home-links'
import { HomeSectionHead, LINK_ROW, MoreLink } from './home-learning-blocks'

const STRIP_CELL = cn(LINK_ROW, 'lg:h-full lg:border-b-0 lg:px-6 lg:py-5 lg:before:inset-2')
const STRIP_COLUMNS = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3' } as const

function rowsClass(strip: boolean, count: number): string {
  if (!strip) return 'flex flex-col rounded-3xl border border-border bg-surface-raised px-4 py-1 shadow-card-rest'
  const columns = STRIP_COLUMNS[Math.min(3, Math.max(1, count)) as keyof typeof STRIP_COLUMNS]
  return cn(
    'flex flex-col rounded-3xl border border-border bg-surface-raised px-4 py-1 shadow-card-rest lg:grid lg:divide-x lg:divide-border lg:rounded-4xl lg:border lg:border-border lg:bg-surface-raised lg:p-0 lg:shadow-card-rest',
    columns,
  )
}

function LinkRow({
  part,
  target,
  lead,
  title,
  titleLang,
  badge,
  detail,
  progressPercent,
  action,
  strip,
}: {
  part: string
  target: HomeLink
  lead: ReactNode
  title: string
  titleLang?: string
  badge?: string
  detail: string
  progressPercent?: number
  action?: string
  strip: boolean
}) {
  return (
    <li className="group/row min-w-0">
      <AppLink {...target} data-part={part} className={cn(strip ? STRIP_CELL : LINK_ROW, 'group group-last/row:border-b-0')}>
        {lead}
        <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span data-part={`${part}/rb/tt`} lang={titleLang} className="max-w-full truncate break-keep type-item">
              {title}
            </span>
            {badge === undefined ? null : <Badge variant="accent">{badge}</Badge>}
          </span>
          <span data-part={`${part}/rb/st`} className="line-clamp-2 text-muted-foreground type-meta">{detail}</span>
          {progressPercent === undefined ? null : (
            <Progress value={clampPercent(progressPercent)} size="sm" aria-label={detail} className="mt-1.5 max-w-44" />
          )}
        </span>
        <span data-part={`${part}/end/go`} className="flex shrink-0 items-center gap-1 text-link type-label">
          {action}
          <ChevronRightIcon aria-hidden="true" className="size-5 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
        </span>
      </AppLink>
    </li>
  )
}

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)

const TILE = 'grid size-11 shrink-0 place-items-center rounded-xl'

export function HomeExams({ part, head, rows, strip = false }: { part: string; head: string; rows: HomeExamRow[]; strip?: boolean }) {
  const t = useT()
  return (
    <section aria-labelledby="home-exams" className="flex h-full min-w-0 flex-col gap-4">
      <HomeSectionHead id="home-exams" part={`${part}/${head}`} title={t('home.exam.title')} more={<MoreLink part={`${part}/${head}/more`} target={{ to: '/exams' }}>{t('home.exam.more')}</MoreLink>} />
      <ul data-part={`${part}/rows`} className={rowsClass(strip, rows.length)}>
        {rows.map((row, index) => {
          const rowPart = `${part}/rows/${nth('row', index)}`
          const sheet = <MiniSheet />
          if (row.kind === 'running') {
            return (
              <LinkRow
                key="running"
                part={rowPart}
                strip={strip}
                target={{ to: '/exams/attempts/$attemptId', params: { attemptId: row.attemptId } }}
                lead={sheet}
                title={row.title}
                badge={t('home.exam.badgeRunning')}
                detail={t('home.exam.running', { answered: row.progress.answered, total: row.progress.total })}
                progressPercent={row.progress.percent}
                action={t('home.exam.resume')}
              />
            )
          }
          if (row.kind === 'fresh')
            return (
              <LinkRow
                key={`fresh-${row.examId}`}
                part={rowPart}
                strip={strip}
                target={{ to: '/exams/$examId', params: { examId: row.examId } }}
                lead={sheet}
                title={row.title}
                detail={t(row.taken ? 'home.exam.practice' : 'home.exam.fresh')}
                action={t('home.exam.start')}
              />
            )
          return (
            <LinkRow
              key="history"
              part={rowPart}
              strip={strip}
              target={{ to: '/exams/history' }}
              lead={<MiniTrophy />}
              title={t('home.exam.history')}
              detail={row.submitted === null ? t('home.tile.offline') : t('home.exam.submitted', { count: row.submitted })}
            />
          )
        })}
      </ul>
    </section>
  )
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const firstLetter = (name: string) => (graphemes.segment(name.trim())[Symbol.iterator]().next().value?.segment ?? '').toLocaleUpperCase()

const SYLLABLE_TILE = 'bg-pillar-vocab text-pillar-vocab-foreground'

export function HomeCurated({ part, head, curated, onNear, strip = false }: { part: string; head: string; curated: HomeCuratedState; onNear: () => void; strip?: boolean }) {
  const t = useT()
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const element = ref.current
    if (element === null) return
    if (typeof IntersectionObserver === 'undefined') {
      onNear()
      return
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        onNear()
        observer.disconnect()
      }
    }, { rootMargin: '400px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [onNear])

  if (curated.status === 'ready' && curated.decks.length === 0) return null
  return (
    <section ref={ref} aria-labelledby="home-curated" className="flex h-full min-w-0 flex-col gap-4">
      <HomeSectionHead id="home-curated" part={`${part}/${head}`} title={t('home.curated.title')} more={<MoreLink part={`${part}/${head}/more`} target={{ to: '/curated' }}>{t('home.curated.all')}</MoreLink>} />
      {curated.status === 'loading' ? (
        <p role="status" className="text-muted-foreground type-body">{t('home.curated.loading')}</p>
      ) : curated.status === 'error' ? (
        <p className="text-muted-foreground type-body">{t('home.curated.offline')}</p>
      ) : (
        <ul data-part={`${part}/rows`} className={rowsClass(strip, curated.decks.length + 1)}>
          {curated.decks.map((deck, index) => (
            <LinkRow
              key={deck.id}
              part={`${part}/rows/${nth('row', index)}`}
              strip={strip}
              target={{ to: '/curated/$deckId', params: { deckId: deck.id } }}
              lead={
                <span aria-hidden="true" lang={deck.nameLang || undefined} className={cn(TILE, 'type-item', SYLLABLE_TILE)}>
                  {firstLetter(deck.name)}
                </span>
              }
              title={deck.name}
              titleLang={deck.nameLang || undefined}
              detail={deck.detail === null ? t('home.curated.cards', { count: deck.cardCount }) : t('home.curated.detail', { detail: deck.detail, count: deck.cardCount })}
              action={t('home.curated.view')}
            />
          ))}
          <LinkRow
            key="browse-library"
            part={`${part}/rows/${nth('row', curated.decks.length)}`}
            strip={strip}
            target={{ to: '/curated' }}
            lead={
              <span aria-hidden="true" className={cn(TILE, 'bg-secondary text-link')}>
                <LibraryBigIcon className="size-5" />
              </span>
            }
            title={t('home.curated.browseTitle')}
            detail={t('home.curated.browseCaption')}
          />
        </ul>
      )}
    </section>
  )
}
