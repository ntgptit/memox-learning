import { ChevronLeftIcon, ChevronRightIcon, FolderPlusIcon, PlusIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Button, buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { deckCoverTransitionName, sharedObjectProps } from '@/shared/lib/view-transition'
import { ActionGroup, AppLink, DeckCover, DeckCoverThumb, HUB_STAGE_BLOCK, HUB_STAGE_LIFT, HubStageWatermark } from '@/shared/ui'

import { isFolderNode, type DeckNode } from '../domain/deck-list-model'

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
      <Button data-part="dhead/cl/btn" data-primary-action="" size="lg" onClick={onResume}>
        {t('deck.home.hero.action.resume')}
        {icon}
      </Button>
    )
  }
  if (deck.action === 'review') {
    return (
      <AppLink data-part="dhead/cl/btn" data-primary-action="" to="/decks/$deckId/review" params={{ deckId: deck.id }} className={className}>
        {t('deck.home.cta.review', { count: deck.dueCount })}
        {icon}
      </AppLink>
    )
  }
  if (deck.action === null) return null
  return (
    <AppLink
      data-part="dhead/cl/btn"
      data-primary-action=""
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

function StageStat({ value, label, emphasis = false, part }: { value: number; label: string; emphasis?: boolean; part: string }) {
  const intl = useIntl()
  const tone = value === 0 ? 'text-muted-foreground' : emphasis ? 'text-link' : 'text-foreground'
  return (
    <div data-part={part} className="flex items-baseline gap-1.5">
      <dd className={cn('order-first tabular-nums type-item md:type-heading', tone)}>{intl.formatNumber(value)}</dd>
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

export function DeckDetailHeader({ deck, meta, menu, onResume, backPath = '/decks' }: DeckDetailHeaderProps) {
  const t = useT()
  const total = deck.stages.learned + deck.stages.late + deck.stages.early + deck.stages.fresh
  const percent = clampPercent(deck.learnedPercent)
  const inProgress = clampPercent(deck.inProgressPercent)
  const holdsDecks = isFolderNode(deck)

  return (
    <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-3 px-4 pt-4 md:px-6 md:pt-5">
      <BackLink backPath={backPath} />
      <div className={HUB_STAGE_LIFT}>
        <section data-part="band" aria-labelledby="deck-title" className={HUB_STAGE_BLOCK}>
          <HubStageWatermark />
          <div className="relative flex min-w-0 flex-col gap-4 px-5 py-5 md:gap-5 md:px-10 md:py-8">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3 lg:block">
                <div className="shrink-0 lg:hidden large-type:hidden" {...sharedObjectProps(deckCoverTransitionName(deck.id), [backPath])}>
                  <DeckCoverThumb size="sm" kind={holdsDecks ? 'folder' : 'deck'} cardCount={deck.cardCount} illustration={{ key: deck.illustrationKey, seed: deck.id }} />
                </div>
                <p data-part="dhead/lead" className="min-w-0 type-meta text-muted-foreground md:type-lead">
                  {meta}
                </p>
              </div>
              <h1 data-part="dhead/h1" id="deck-title" data-free-name="" aria-label={deck.name} className="text-balance type-title break-words text-foreground md:type-display">
                {glueLastWord(deck.name)}
              </h1>
              {deck.hidden ? <p className="type-meta text-muted-foreground">{t('deck.manage.hiddenHint')}</p> : null}
            </div>

            <div className="flex flex-col gap-2.5">
              <dl data-part="dhead/stats" className="flex flex-wrap items-baseline gap-x-5 gap-y-1 md:gap-x-7">
                <StageStat part="dhead/stats/stat" value={deck.dueCount} label={t('deck.detail.statDue')} emphasis={deck.dueCount > 0} />
                <StageStat part="dhead/stats/stat-2" value={deck.newCount} label={t('deck.detail.statNew')} />
                <StageStat part="dhead/stats/stat-3" value={deck.stages.learned} label={t('deck.detail.statLearned')} />
              </dl>
              <Progress
                data-part="dhead/dprog"
                value={percent}
                secondaryValue={inProgress}
                aria-label={t('deck.progressLabel', { name: deck.name })}
                className="max-w-md flex-col gap-1.5"
              >
                <span data-part="dhead/dprog/meta" className="type-meta text-muted-foreground">
                  {t('deck.page.learnedLine', { percent, learned: deck.stages.learned, total })}
                </span>
              </Progress>
              {deck.action === null && deck.learned ? <p className="type-meta text-muted-foreground">{t('deck.page.learnedHint')}</p> : null}
            </div>

            <div data-part="dhead/cl" className="flex items-end gap-2.5 pt-1 md:items-center md:pt-2">
              <ActionGroup className="min-w-0 flex-1 md:w-auto md:flex-none">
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
          </div>

          <div
            data-part="dhead/cvw"
            aria-hidden="true"
            className="relative hidden w-64 shrink-0 items-center justify-center py-8 pr-10 pl-4 lg:flex xl:w-72 large-type:hidden"
            {...sharedObjectProps(deckCoverTransitionName(deck.id), [backPath])}
          >
            <DeckCover
              kind={holdsDecks ? 'folder' : 'deck'}
              pair={deck.pairLabel}
              illustration={{ key: deck.illustrationKey, seed: deck.id }}
              size="hero"
              part="dhead/cvw"
              className="w-full"
            />
          </div>
        </section>
      </div>
    </div>
  )
}
