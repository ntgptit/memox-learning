import { ChevronRightIcon, DownloadIcon, PlusIcon } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, ClassTicket, CoverIllustration, DECK_TILE_GRID, DECK_TILE_SURFACE, DeckCoverThumb, EMPTY_STATE_ILLUSTRATION, MiniKey } from '@/shared/ui'

import type { HomeStudyingDeck } from '../domain/home-blocks'
import type { HomeLink } from '../domain/home-links'
import { isDueSoon } from '../domain/next-carousel'
import type { HomeClassTicket } from '../screens/home-model'

export const LINK_ROW = 'relative isolate flex min-h-18 items-center gap-3.5 border-b border-border py-3 before:absolute before:-inset-x-3 before:inset-y-1 before:-z-10 before:rounded-2xl before:transition-colors hover:before:bg-secondary'

const QUICK_ACTION = buttonVariants({
  variant: 'default',
  size: 'sm',
  className: 'hidden md:inline-flex absolute right-3.5 bottom-3.5 shadow-card-hover opacity-0 pointer-events-none motion-reduce:transition-none group-hover/deck:opacity-100 group-hover/deck:pointer-events-auto group-focus-within/deck:opacity-100 group-focus-within/deck:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto',
})

export function HomeSectionHead({ id, part, title, tools, more }: { id: string; part: string; title: string; tools?: ReactNode; more?: ReactNode }) {
  return (
    <div data-part={part} className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 id={id} data-part={`${part}/h2`} className="type-heading md:flex-1">
        {title}
      </h2>
      {tools}
      {more}
    </div>
  )
}

export function MoreLink({ part, target, children }: { part: string; target: HomeLink; children: ReactNode }) {
  return (
    <AppLink {...target} data-part={part} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-link type-label hover:underline">
      {children}
      <ChevronRightIcon aria-hidden="true" className="size-4" />
    </AppLink>
  )
}

export function HomeClasses({ part, classes }: { part: string; classes: HomeClassTicket[] }) {
  const t = useT()
  const { formatDate } = useIntl()
  const [now] = useState(() => new Date())
  return (
    <section aria-labelledby="home-classes" data-part={part} className={cn('flex flex-col gap-4', classes.length > 0 && 'h-full')}>
      <HomeSectionHead id="home-classes" part={`${part}/sh`} title={t('home.classes.title')} more={<MoreLink part={`${part}/sh/more`} target={{ to: '/classes' }}>{t('home.classes.more')}</MoreLink>} />
      <ul data-part={`${part}/g2`} className={cn('grid gap-2', classes.length === 0 ? null : 'flex-1 lg:grid-cols-2 lg:gap-x-6 lg:*:last:odd:col-span-2')}>
        {classes.map((ticket, index) => (
          <li key={ticket.id} className="min-w-0">
            <AppLink to="/classes/$classId" params={{ classId: ticket.id }} data-part={`${part}/g2/${nth('tk', index)}`} className="block h-full rounded-3xl">
              <ClassTicket
                code={ticket.mark}
                name={ticket.name}
                meta={ticket.teacher ?? ''}
                task={
                  ticket.assignment === null ? undefined : (
                    <>
                      <span className="min-w-0 truncate">
                        {t('home.next.assignment.ticketLead')} <span className="text-object-foreground">{ticket.assignment.title}</span>
                      </span>
                      <Badge variant={isDueSoon(ticket.assignment.dueAt, now) ? 'secondary' : 'outline'}>
                        {ticket.assignment.dueAt === null
                          ? t('home.next.assignment.anyTime')
                          : t('home.next.assignment.due', { date: formatDate(ticket.assignment.dueAt, { day: 'numeric', month: 'numeric', hour: 'numeric', minute: 'numeric' }) })}
                      </Badge>
                    </>
                  )
                }
              />
            </AppLink>
          </li>
        ))}
        <li className="min-w-0">
          <JoinSlot part={`${part}/g2/join`} />
        </li>
      </ul>
    </section>
  )
}

function JoinSlot({ part }: { part: string }) {
  const t = useT()
  return (
    <AppLink
      to="/study"
      search={{ join: true }}
      data-part={part}
      className="group flex h-full min-h-18 items-center gap-4 rounded-3xl border-2 border-dashed border-rail bg-surface-raised/85 px-5 py-4 shadow-card-rest transition duration-200 ease-out hover:bg-surface-raised hover:shadow-card-hover motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none"
    >
      <span data-part={`${part}/stub`} className="flex shrink-0 items-center self-stretch border-r border-dashed border-border pr-4">
        <MiniKey part={`${part}/lic`} />
      </span>
      <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-1">
        <span data-part={`${part}/rb/tt`} className="type-item">{t('home.classes.join')}</span>
        <span data-part={`${part}/rb/st`} className="text-muted-foreground type-meta">{t('home.class.join.caption')}</span>
      </span>
      <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
    </AppLink>
  )
}

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)

function StudyingDeckTile({ deck, cvw, multiPair }: { deck: HomeStudyingDeck; cvw: string; multiPair: boolean }) {
  const t = useT()
  const metaId = useId()
  const isDue = deck.dueCount > 0
  const hasQuickAction = isDue || deck.newCount > 0
  const quickLabel = isDue ? t('home.studying.quickReview') : t('home.studying.quickLearn')
  const quickTarget = isDue
    ? ({ to: '/decks/$deckId/review', params: { deckId: deck.id } } as const)
    : ({ to: '/decks/$deckId/learn', params: { deckId: deck.id } } as const)
  const hoverRoom = hasQuickAction ? 'motion-safe:transition-all motion-reduce:transition-none md:group-hover/deck:pr-32 md:group-focus-within/deck:pr-32' : undefined
  return (
    <li data-part={cvw} className="group/deck relative flex h-full min-w-0 flex-col">
      <AppLink
        to="/decks/$deckId"
        params={{ deckId: deck.id }}
        aria-label={t('home.studying.cover', { name: deck.name })}
        aria-describedby={metaId}
        className={DECK_TILE_SURFACE}
      >
        <DeckCoverThumb size="lg" part={`${cvw}/cv`} illustration={{ key: deck.illustrationKey, seed: deck.id }} />
        <div data-slot="deck-tile-body" className="@container flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex min-h-5 items-center justify-between gap-2">
            <p data-part={`${cvw}/cv-t`} data-free-name="" className="min-w-0 flex-1 truncate text-foreground type-item">
              {deck.name}
            </p>
            {multiPair ? (
              <span data-chip="" data-part={`${cvw}/cv/pr`} className="inline-flex min-h-5 shrink-0 items-center rounded-full bg-chip px-2 text-muted-foreground type-meta">
                {deck.pair}
              </span>
            ) : null}
          </div>
          <div className={cn('flex min-h-6 min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1', hoverRoom)}>
            <p id={metaId} data-part={`${cvw}/cv-s`} className="min-w-0 truncate text-muted-foreground type-meta">
              <span className={isDue ? 'hidden @3xs:inline' : undefined}>
                {t('home.studying.cards', { count: deck.cardCount })}
                {' · '}
              </span>
              {t('deck.cover.learned', { percent: deck.learnedPercent })}
              {!isDue && deck.newCount > 0 ? ` · ${t('home.studying.fresh', { count: deck.newCount })}` : null}
            </p>
            {isDue ? (
              <span
                data-chip=""
                data-part={`${cvw}/cv/due`}
                className="inline-flex min-h-6 shrink-0 items-center gap-1.5 rounded-full bg-accent px-2.5 text-accent-foreground type-label md:group-hover/deck:hidden md:group-focus-within/deck:hidden"
              >
                <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                {t('home.studying.due', { count: deck.dueCount })}
              </span>
            ) : null}
          </div>
          <div className={cn('mt-auto', hoverRoom)}>
            <Progress
              data-part={`${cvw}/cv-m`}
              value={clampPercent(deck.learnedPercent)}
              secondaryValue={clampPercent(deck.inProgressPercent)}
              size="sm"
              aria-label={t('deck.cover.learned', { percent: deck.learnedPercent })}
            />
          </div>
        </div>
      </AppLink>
      {hasQuickAction ? (
        <AppLink {...quickTarget} data-part={`${cvw}/act`} aria-label={`${quickLabel} — ${deck.name}`} className={QUICK_ACTION}>
          {quickLabel}
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </AppLink>
      ) : null}
    </li>
  )
}

export function HomeStudying({ part, decks, tools }: { part: string; decks: HomeStudyingDeck[]; tools: ReactNode }) {
  const t = useT()
  const multiPair = new Set(decks.map((deck) => deck.pair)).size > 1
  return (
    <section aria-labelledby="home-studying" data-part={part} className="flex flex-col gap-4">
      <HomeSectionHead id="home-studying" part={`${part}/sh`} title={t('home.studying.title')} tools={tools} more={<MoreLink part={`${part}/sh/more`} target={{ to: '/decks' }}>{t('home.studying.all')}</MoreLink>} />
      {decks.length === 0 ? (
        <div data-part={`${part}/empty`} className="flex flex-col items-start gap-4 rounded-3xl border border-border bg-surface-raised p-5 shadow-card-rest sm:flex-row sm:items-center md:p-6">
          <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-HOME-STUDYING-EMPTY']} seed="ST-C-HOME-STUDYING-EMPTY" className="size-20 shrink-0" />
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-muted-foreground type-body">{t('home.empty.body')}</p>
            <ActionGroup className="gap-2">
              <AppLink to="/curated" className={buttonVariants({ variant: 'outline' })}>
                {t('home.empty.curated')}
              </AppLink>
              <AppLink to="/decks/new" className={buttonVariants({ variant: 'outline' })}>
                {t('home.empty.create')}
              </AppLink>
            </ActionGroup>
          </div>
        </div>
      ) : (
        <ul data-part={`${part}/g5`} className={DECK_TILE_GRID}>
          {decks.map((deck, index) => (
            <StudyingDeckTile key={deck.id} deck={deck} cvw={`${part}/g5/${nth('cvw', index)}`} multiPair={multiPair} />
          ))}
        </ul>
      )}
    </section>
  )
}

export function HomeDeckTools({ part, withCreate, className }: { part: string; withCreate: boolean; className?: string }) {
  const t = useT()
  const tool = buttonVariants({ variant: 'outline' })
  return (
    <ActionGroup data-part={part} className={className}>
      <AppLink to="/decks/import" data-part={`${part}/btn`} className={tool}>
        <DownloadIcon data-icon="inline-start" aria-hidden="true" />
        {t('home.tile.import')}
      </AppLink>
      {withCreate ? (
        <AppLink to="/decks/new" data-part={`${part}/btn-2`} className={tool}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('home.tools.create')}
        </AppLink>
      ) : null}
    </ActionGroup>
  )
}
