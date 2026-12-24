import { ChevronRightIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { useIntl } from 'react-intl'

import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, HUB_STAGE_BLOCK, HUB_STAGE_FOOT, HUB_STAGE_LIFT, HUB_STAGE_WORDS, HubStageWatermark, StudyCard, StudyCardDeck, StudyCardHeader, StudyCardWord } from '@/shared/ui'

import type { LibraryPlan, LibraryStep, LibraryTarget } from '../screens/library-plan'

export interface DeckHubStageCard {
  word: string
  lang: string
  deck: string
}

const BLOCK = cn(HUB_STAGE_BLOCK, 'md:min-h-72')
const FOOT = cn(HUB_STAGE_FOOT, 'md:pt-6')
const ACTION = 'w-full md:w-auto md:self-start'
const TITLE_ID = 'deck-hub-stage-title'
const STEP_HINT = { review: 'deck.home.library.reviewHint', resume: 'deck.home.hero.resumeHint', learn: 'deck.home.hero.learnHint' } as const

function StepLink({ step, pair, ...props }: { step: LibraryStep; pair: LibraryTarget } & Omit<ComponentProps<'a'>, 'href'>) {
  const search = { first: pair.firstLanguageId, second: pair.secondLanguageId }
  return step === 'review' ? <AppLink to="/decks/review" search={search} {...props} /> : <AppLink to="/decks/learn" search={search} {...props} />
}

function StageAction({ step, targets, label }: { step: LibraryStep; targets: readonly LibraryTarget[]; label: string }) {
  const t = useT()
  const [only, ...others] = targets
  if (only === undefined) return null
  if (others.length === 0) {
    return (
      <StepLink data-part="band/btn" data-primary-action="" step={step} pair={only} className={buttonVariants({ size: 'lg', className: ACTION })}>
        {label}
      </StepLink>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-part="band/btn" data-primary-action="" render={<Button size="lg" className={ACTION} />}>
        {label}
        <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t('deck.home.pairTitle')}</DropdownMenuLabel>
          {targets.map((target) => (
            <DropdownMenuItem key={target.key} render={<StepLink step={step} pair={target} />}>
              {t('deck.root.learnPair', { pair: target.label, count: target.count })}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function StageCard({ card }: { card: DeckHubStageCard }) {
  const desktop = useFormFactor() === 'desktop'
  return (
    <div aria-hidden="true" className="relative col-start-2 row-start-1 self-center pr-5 pl-3 md:row-span-2 md:pr-12 md:pl-6 large-type:hidden">
      <StudyCard data-part="band/scl" size={desktop ? 'laptop' : 'compact'}>
        <StudyCardHeader>
          <StudyCardDeck>{card.deck}</StudyCardDeck>
        </StudyCardHeader>
        <StudyCardWord lang={card.lang}>{card.word}</StudyCardWord>
      </StudyCard>
    </div>
  )
}

export function DeckHubStage({ plan, label, card }: { plan: LibraryPlan; label: string; card: DeckHubStageCard | null }) {
  const t = useT()
  const { formatNumber } = useIntl()
  const { step } = plan
  const review = step === 'review'
  const figure = review ? plan.dueCount : plan.newCount
  const left = review && plan.newCount > 0 ? t('deck.home.stage.newLeft', { count: plan.newCount }) : null
  const action = step === null ? null : review ? t('deck.home.cta.review', { count: plan.dueCount }) : step === 'learn' ? t('deck.home.cta.learn', { count: plan.newCount }) : t('deck.home.hero.action.resume')
  return (
    <div className={HUB_STAGE_LIFT}>
      <section aria-labelledby={TITLE_ID} data-part="band" className={BLOCK}>
        <HubStageWatermark />
        <div className={cn(HUB_STAGE_WORDS, step === null && 'pb-5 md:pb-8')}>
          <p data-part="band/lb" className="inline-flex w-fit max-w-full items-center rounded-full border border-border bg-card px-3 py-1 type-label text-muted-foreground">
            <span className="truncate">{label}</span>
          </p>
          {step === null ? (
            <h2 id={TITLE_ID} data-part="band/h2" className="mt-3.5 type-title">
              {t('deck.home.hero.done')}
            </h2>
          ) : (
            <h2 id={TITLE_ID} data-part="band/h2" className="mt-4 flex flex-wrap items-baseline gap-x-2 md:mt-6 md:gap-x-3">
              <span data-part="band/score/b" className="type-score">{formatNumber(figure)}</span>{' '}
              <span data-part="band/score/u" className="type-lead whitespace-nowrap text-muted-foreground">
                {t(review ? 'deck.home.stage.dueUnit' : 'deck.home.stage.newUnit', { count: figure })}
              </span>
            </h2>
          )}
          <p data-part="band/meta" className="mt-2 type-meta text-muted-foreground md:mt-3 md:type-lead">
            <span className={left === null ? undefined : 'max-md:hidden'}>{step === null ? t('deck.home.hero.doneHint') : t(STEP_HINT[step])}</span>
            {left === null ? null : (
              <>
                {' '}
                <span>{left}</span>
              </>
            )}
          </p>
        </div>
        {card === null || card.word === '' ? null : <StageCard card={card} />}
        {step === null || action === null ? null : (
          <div className={FOOT}>
            <StageAction step={step} targets={plan.targets} label={action} />
          </div>
        )}
      </section>
    </div>
  )
}

export function DeckHubStageSkeleton() {
  const t = useT()
  return (
    <div className={HUB_STAGE_LIFT}>
      <div role="status" aria-busy="true" aria-label={t('common.loading')} data-part="band" className={BLOCK}>
        <HubStageWatermark />
        <div className={HUB_STAGE_WORDS}>
          <Skeleton className="h-7 w-28" />
          <Skeleton className="mt-4 h-14 w-40 md:mt-6 md:h-20 md:w-64" />
          <Skeleton className="mt-2 h-5 w-36 md:mt-3 md:w-80" />
        </div>
        <div className={FOOT}>
          <Skeleton className="h-12 w-full md:h-13 md:w-40" />
        </div>
      </div>
    </div>
  )
}
