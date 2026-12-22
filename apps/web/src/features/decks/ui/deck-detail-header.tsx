import { ChevronLeftIcon, ChevronRightIcon, FolderPlusIcon, PlusIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Button, buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { deckCoverTransitionName, sharedObjectProps } from '@/shared/lib/view-transition'
import { ActionGroup, AppLink, DeckCover, SectionSurface } from '@/shared/ui'

import { isFolderNode, type DeckNode } from '../domain/deck-list-model'

import { DeckStageFrame } from './deck-blocks'

function BackLink({ backPath = '/decks' }: { backPath?: string }) {
  const t = useT()
  const parentId = backPath.startsWith('/decks/') ? backPath.slice('/decks/'.length) : null
  const className = 'inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground max-md:hidden'
  const content = (
    <>
      <ChevronLeftIcon aria-hidden="true" data-part="more/i" className="size-4" />
      {t('deck.home.title')}
    </>
  )
  if (parentId !== null && parentId !== '') {
    return (
      <AppLink to="/decks/$deckId" params={{ deckId: parentId }} data-part="more" className={className}>
        {content}
      </AppLink>
    )
  }
  return (
    <AppLink to="/decks" data-part="more" className={className}>
      {content}
    </AppLink>
  )
}

function StudyLink({ deck, onResume }: { deck: DeckNode; onResume?: () => void }) {
  const t = useT()
  const className = buttonVariants({ size: 'lg' })
  const icon = <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
  if (deck.action === 'resume' && onResume !== undefined) {
    return (
      <Button data-part="dhead/cl/btn" size="lg" onClick={onResume}>
        {t('deck.home.hero.action.resume')}
        {icon}
      </Button>
    )
  }
  if (deck.action === 'review') {
    return (
      <AppLink data-part="dhead/cl/btn" to="/decks/$deckId/review" params={{ deckId: deck.id }} className={className}>
        {t('deck.home.cta.review', { count: deck.dueCount })}
        {icon}
      </AppLink>
    )
  }
  if (deck.action === null) return null
  return (
    <AppLink
      data-part="dhead/cl/btn"
      to="/decks/$deckId/learn"
      params={{ deckId: deck.id }}
      search={deck.action === 'resume' ? { session: 'continue' } : {}}
      className={className}
    >
      {deck.action === 'resume' ? t('deck.home.hero.action.resume') : t('deck.home.cta.learn', { count: deck.newCount })}
      {icon}
    </AppLink>
  )
}

function Stat({ value, label, emphasis = false, part }: { value: number; label: string; emphasis?: boolean; part: string }) {
  const intl = useIntl()
  const tone = value === 0 ? 'text-muted-foreground' : emphasis ? 'text-link' : 'text-foreground'
  return (
    <div data-part={part} className="flex min-w-16 flex-col">
      <dd className={cn('order-first tabular-nums type-stat', tone)}>{intl.formatNumber(value)}</dd>
      <dt className="type-meta text-muted-foreground">{label}</dt>
    </div>
  )
}

export interface DeckDetailHeaderProps {
  deck: DeckNode
  meta: string
  terms?: readonly string[]
  menu: ReactNode
  onResume?: () => void
  backPath?: string
  boxDistribution?: readonly number[]
}

const SRS_SEGMENT_TONE = [
  'bg-srs-box-0',
  'bg-srs-box-1',
  'bg-srs-box-2',
  'bg-srs-box-3',
  'bg-srs-box-4',
  'bg-srs-box-5',
  'bg-srs-box-6',
  'bg-srs-box-7',
  'bg-srs-box-8',
] as const

function SrsDistributionBar({ counts, label }: { counts: readonly number[]; label: string }) {
  const total = counts.reduce((sum, count) => sum + count, 0)
  if (total <= 0) return null
  return (
    <div data-slot="srs-distribution-bar" role="img" aria-label={label} className="flex h-2 w-full max-w-sm overflow-hidden rounded-full bg-rail">
      {counts.map((count, index) => {
        if (count <= 0) return null
        const tone = SRS_SEGMENT_TONE[index]
        if (tone === undefined) return null
        return <span key={index} data-srs-box={index} style={{ flexGrow: count }} className={cn('h-full min-w-1', tone)} />
      })}
    </div>
  )
}

export function DeckDetailHeader({ deck, meta, menu, onResume, backPath = '/decks', boxDistribution }: DeckDetailHeaderProps) {
  const t = useT()
  const total = deck.stages.learned + deck.stages.late + deck.stages.early + deck.stages.fresh
  const percent = deck.learnedPercent
  const holdsDecks = isFolderNode(deck)
  const tray = (
    <SectionSurface surface="tray" className="flex flex-col gap-5 p-5 md:p-6 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <dl data-part="dhead/stats" className="flex flex-wrap gap-x-8 gap-y-2 md:gap-x-10">
          <Stat part="dhead/stats/stat" value={deck.dueCount} label={t('deck.detail.statDue')} emphasis={deck.dueCount > 0} />
          <Stat part="dhead/stats/stat-2" value={deck.newCount} label={t('deck.detail.statNew')} />
          <Stat part="dhead/stats/stat-3" value={deck.stages.learned} label={t('deck.detail.statLearned')} />
        </dl>
        <Progress data-part="dhead/dprog" value={percent} secondaryValue={deck.inProgressPercent} aria-label={t('deck.progressLabel', { name: deck.name })} className="max-w-sm flex-col gap-2">
          <span data-part="dhead/dprog/meta" className="type-meta text-muted-foreground">
            {t('deck.page.learnedLine', { percent, learned: deck.stages.learned, total })}
          </span>
        </Progress>
        {boxDistribution === undefined ? null : <SrsDistributionBar counts={boxDistribution} label={t('deck.detail.srsDistribution')} />}
        {deck.action === null && deck.learned ? <p className="type-meta text-muted-foreground">{t('deck.page.learnedHint')}</p> : null}
      </div>
      <div data-part="dhead/cl" className="flex shrink-0 items-end gap-3 border-t border-border pt-4 sm:items-center lg:border-t-0 lg:pt-0">
        <ActionGroup className="min-w-0 flex-1 lg:w-auto lg:flex-none">
          <StudyLink deck={deck} onResume={onResume} />
          {holdsDecks ? (
            <AppLink to="/decks/new" search={{ parent: deck.id }} className={buttonVariants({ variant: 'outline' })}>
              <FolderPlusIcon data-icon="inline-start" aria-hidden="true" />
              {t('deck.manage.addSub')}
            </AppLink>
          ) : (
            <AppLink data-part="dhead/cl/btn-2" to="/decks/$deckId/cards/new" params={{ deckId: deck.id }} className={buttonVariants({ variant: 'outline' })}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {t('card.list.add')}
            </AppLink>
          )}
        </ActionGroup>
        {menu}
      </div>
    </SectionSurface>
  )
  return (
    <DeckStageFrame tray={tray}>
      <div className="flex flex-col gap-3 md:gap-4">
        <BackLink backPath={backPath} />
        <section
          data-part="dhead"
          aria-labelledby="deck-title"
          className="flex flex-col gap-4 lg:grid lg:grid-cols-4 lg:items-start lg:gap-x-6 lg:gap-y-0"
        >
          <div data-part="dhead/cvw" className="w-48 shrink-0 md:w-72 lg:w-auto" {...sharedObjectProps(deckCoverTransitionName(deck.id), [backPath])}>
            <DeckCover
              kind={holdsDecks ? 'folder' : 'deck'}
              pair={deck.pairLabel}
              illustration={{ key: deck.illustrationKey, seed: deck.id }}
              size="hero"
              part="dhead/cvw"
            />
          </div>
          <div data-part="dhead/txt" className="flex min-w-0 flex-1 flex-col gap-2 lg:col-span-3">
            <h1 data-part="dhead/h1" id="deck-title" data-free-name="" aria-label={deck.name} className="text-balance type-display break-words text-foreground">
              {glueLastWord(deck.name)}
            </h1>
            <p data-part="dhead/lead" className="type-lead text-muted-foreground">
              {meta}
            </p>
            {deck.hidden ? <p className="type-meta text-muted-foreground">{t('deck.manage.hiddenHint')}</p> : null}
          </div>
        </section>
      </div>
    </DeckStageFrame>
  )
}
