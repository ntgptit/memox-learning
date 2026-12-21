import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION } from '@/shared/ui'

import { TodayDeckRow } from './today-deck-row'
import { TodayProgressPanel } from './today-progress-panel'
import type { TodayAllAction, TodayLists, TodayRow, TodayViewProps } from './today-view-types'

const BENTO_CARD = 'rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6'

export function TodayView({ dateLabel, lists, panel }: TodayViewProps) {
  const t = useT()
  return (
    <div data-part="side" className="relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16">
      <TodayStage dateLabel={dateLabel} lists={lists} />
      <div className="mx-auto grid w-full max-w-312 gap-6 px-4 pt-6 md:gap-8 md:px-6 md:pt-8 lg:grid-cols-12">
        <section
          aria-labelledby="today-title"
          aria-busy={lists.status === 'loading' || undefined}
          className={cn(
            BENTO_CARD,
            'flex min-w-0 flex-col',
            lists.status === 'loading' ? 'gap-4' : 'gap-8',
            panel === 'unavailable' ? 'lg:col-span-12' : 'lg:col-span-7 xl:col-span-8',
          )}
        >
          <TodayBody lists={lists} />
        </section>
        {panel === 'unavailable' ? null : (
          <aside
            aria-label={t('today.progress.title')}
            aria-busy={panel === null || undefined}
            data-part="side/panel"
            className={cn(BENTO_CARD, 'flex min-w-0 flex-col gap-6 lg:col-span-5 xl:col-span-4')}
          >
            {panel === null ? <PanelSkeleton /> : <TodayProgressPanel panel={panel} />}
          </aside>
        )}
      </div>
    </div>
  )
}

function TodayStage({ dateLabel, lists }: { dateLabel: string; lists: TodayLists }) {
  const t = useT()
  const intl = useIntl()
  const hasWork = lists.status === 'ready' && (lists.due.length > 0 || lists.fresh.length > 0)
  const parts =
    lists.status === 'ready'
      ? [
          lists.due.length > 0 ? t('today.lead.due', { cards: lists.dueTotal, decks: lists.due.length }) : null,
          lists.fresh.length > 0 ? t('today.lead.new', { cards: lists.newTotal, decks: lists.fresh.length }) : null,
        ].filter((part) => part !== null)
      : []
  const showKpis = lists.status === 'ready' && (lists.dueTotal > 0 || lists.newTotal > 0)
  return (
    <div className="relative mx-auto w-full max-w-312 md:px-6 md:pt-4">
      <div data-part="band" className="dark scheme-stage overflow-x-clip rounded-b-4xl bg-stage px-4 pt-4 pb-6 text-foreground shadow-paper-lift md:rounded-4xl md:px-10 md:pt-8 md:pb-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="flex min-w-0 flex-col gap-3 lg:col-span-8">
            <AppLink
              to="/study"
              data-part="more"
              className="hidden min-h-11 w-fit items-center gap-1 rounded-lg type-label text-muted-foreground hover:text-foreground md:inline-flex"
            >
              <ChevronLeftIcon aria-hidden="true" className="size-4" />
              {t('nav.area.study')}
            </AppLink>
            <h1 id="today-title" data-part="side/h1" className="type-display text-foreground max-md:sr-only">
              {t('today.title')}
            </h1>
            {lists.status === 'loading' ? (
              <div aria-hidden="true" className="flex flex-col gap-3">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-12 w-56" />
              </div>
            ) : hasWork ? (
              <>
                <p data-part="side/lead" className="type-lead text-muted-foreground">
                  {t('today.lead', { date: dateLabel, parts: parts.join(', ') })}
                </p>
                <ActionGroup data-part="side/cl" className="mt-2">
                  {lists.reviewAll === null ? null : <AllLink action={lists.reviewAll} kind="review" primary part="side/cl/btn" />}
                  {lists.learnAll === null ? null : (
                    <AllLink action={lists.learnAll} kind="learn" primary={lists.reviewAll === null} part={lists.reviewAll === null ? 'side/cl/btn' : 'side/cl/btn-2'} />
                  )}
                </ActionGroup>
              </>
            ) : (
              <p data-part="side/lead" className="type-lead text-muted-foreground">
                {dateLabel}
              </p>
            )}
          </div>
          {showKpis ? (
            <dl className="hidden lg:col-span-4 lg:grid lg:grid-cols-2 lg:gap-3">
              <div className="flex flex-col-reverse justify-between gap-1 rounded-2xl border border-border bg-card p-4">
                <dt className="type-meta text-muted-foreground">{t('today.stage.due')}</dt>
                <dd className="type-stat text-foreground tabular-nums">{intl.formatNumber(lists.dueTotal)}</dd>
              </div>
              <div className="flex flex-col-reverse justify-between gap-1 rounded-2xl border border-border bg-card p-4">
                <dt className="type-meta text-muted-foreground">{t('today.stage.new')}</dt>
                <dd className="type-stat text-foreground tabular-nums">{intl.formatNumber(lists.newTotal)}</dd>
              </div>
            </dl>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function PanelSkeleton() {
  return (
    <>
      <div aria-hidden="true" className="flex items-center gap-4">
        <Skeleton className="size-16 shrink-0" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
      <Skeleton aria-hidden="true" className="h-16" />
      <Skeleton aria-hidden="true" className="h-12" />
    </>
  )
}

function TodayBody({ lists }: { lists: TodayLists }) {
  const t = useT()
  if (lists.status === 'loading') {
    return (
      <>
        <p role="status" className="sr-only type-meta">
          {t('common.loading')}
        </p>
        <Skeleton aria-hidden="true" className="h-6 w-40" />
        <Skeleton aria-hidden="true" className="h-18" />
        <Skeleton aria-hidden="true" className="h-18" />
        <Skeleton aria-hidden="true" className="h-18" />
      </>
    )
  }
  if (lists.status === 'error') {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t('today.error')}</AlertDescription>
      </Alert>
    )
  }
  if (lists.due.length === 0 && lists.fresh.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-TODAY-EMPTY']} seed="ST-C-TODAY-EMPTY" className="size-24" />
          </EmptyMedia>
          <EmptyTitle className="text-balance">{t('today.emptyTitle')}</EmptyTitle>
          <EmptyDescription>{t('today.emptyBody')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <AppLink to="/decks" className={buttonVariants({ variant: 'outline' })}>
            {t('today.emptyAction')}
          </AppLink>
        </EmptyContent>
      </Empty>
    )
  }
  return (
    <>
      <TodaySection id="today-due" part="side/sec" title={t('today.section.due')} rows={lists.due} kind="review" />
      <TodaySection id="today-new" part={lists.due.length === 0 ? 'side/sec' : 'side/sec-2'} title={t('today.section.new')} rows={lists.fresh} kind="learn" />
    </>
  )
}

function AllLink({ action, kind, primary, part }: { action: TodayAllAction; kind: 'review' | 'learn'; primary: boolean; part: string }) {
  const t = useT()
  const label =
    action.pair === null
      ? t(kind === 'review' ? 'today.reviewAll' : 'today.learnAll', { count: action.count })
      : t(kind === 'review' ? 'today.reviewPair' : 'today.learnPair', { count: action.count, pair: action.pair })
  return (
    <AppLink {...action.target} data-part={part} className={buttonVariants({ variant: primary ? 'default' : 'outline', size: 'lg' })}>
      <span data-part={`${part}/span`}>{label}</span>
      {primary ? <ChevronRightIcon data-icon="inline-end" aria-hidden="true" /> : null}
    </AppLink>
  )
}

function TodaySection({ id, part, title, rows, kind }: { id: string; part: string; title: string; rows: TodayRow[]; kind: 'review' | 'learn' }) {
  if (rows.length === 0) return null
  return (
    <section aria-labelledby={id} data-part={part} className="flex flex-col gap-3">
      <h2 id={id} data-part={`${part}/sh/h2`} className="type-heading text-foreground">
        {title}
      </h2>
      <ul data-part={`${part}/rows`} className="flex flex-col divide-y divide-border">
        {rows.map((row, index) => (
          <TodayDeckRow key={row.id} part={`${part}/rows/${index === 0 ? 'row' : `row-${index + 1}`}`} row={row} kind={kind} />
        ))}
      </ul>
    </section>
  )
}
