import { ChevronRightIcon } from 'lucide-react'
import type { ComponentProps } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, SectionSurface } from '@/shared/ui'

import type { LibraryPlan, LibraryStep, LibraryTarget } from '../screens/library-plan'

const STEP_HINT = { review: 'deck.home.library.reviewHint', resume: 'deck.home.hero.resumeHint', learn: 'deck.home.hero.learnHint' } as const

function StepLink({ step, pair, ...props }: { step: LibraryStep; pair: LibraryTarget } & Omit<ComponentProps<'a'>, 'href'>) {
  const search = { first: pair.firstLanguageId, second: pair.secondLanguageId }
  return step === 'review' ? <AppLink to="/decks/review" search={search} {...props} /> : <AppLink to="/decks/learn" search={search} {...props} />
}

export function LibraryBand({ plan, label }: { plan: LibraryPlan; label: string }) {
  const t = useT()
  const { step, targets } = plan
  const done = step === null && plan.dueCount + plan.newCount === 0
  const action = step === null ? null : step === 'review' ? t('deck.home.cta.review', { count: plan.dueCount }) : step === 'learn' ? t('deck.home.cta.learn', { count: plan.newCount }) : t('deck.home.hero.action.resume')
  const primary = buttonVariants({ size: 'lg', className: 'self-start md:self-auto' })
  return (
    <SectionSurface
      as="section"
      surface="tray"
      density="flush"
      data-part="panel"
      aria-labelledby="library-band-title"
      className="flex flex-col gap-4 px-5 py-5 md:flex-row md:items-center md:justify-between md:gap-6 md:px-8 md:py-6"
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <h2 data-part="panel/h3" id="library-band-title" className="type-item text-foreground">
          {done ? t('deck.home.hero.done') : label}
        </h2>
        {done ? null : (
          <p className="text-pretty type-body tabular-nums text-foreground">{t('deck.home.library.summary', { due: plan.dueCount, fresh: plan.newCount })}</p>
        )}
        <p data-part="panel/meta" className="type-meta text-muted-foreground">{step === null ? t('deck.home.hero.doneHint') : t(STEP_HINT[step])}</p>
      </div>
      {step === null || action === null ? null : targets.length === 1 ? (
        <StepLink data-part="panel/btn" step={step} pair={targets[0]!} className={primary}>
          {action}
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </StepLink>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger data-part="panel/btn" render={<Button size="lg" className="self-start md:self-auto" />}>
            {action}
            <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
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
      )}
    </SectionSurface>
  )
}
