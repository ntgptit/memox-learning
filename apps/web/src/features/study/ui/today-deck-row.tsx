import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { AppLink, DeckCoverThumb } from '@/shared/ui'

import type { TodayRow } from './today-view-types'

export function TodayDeckRow({ part, row, kind }: { part: string; row: TodayRow; kind: 'review' | 'learn' }) {
  const t = useT()
  const isMobile = useIsMobile()
  const counts =
    kind === 'review'
      ? [t('today.row.due', { count: row.dueCount }), row.newCount > 0 ? t('today.row.new', { count: row.newCount }) : null].filter((line) => line !== null).join(', ')
      : t('today.row.new', { count: row.newCount })
  const showPair = row.pair !== undefined && row.pair !== null && row.pair !== ''
  const learnedPercent = row.learnedPercent
  const showProgress = row.cardCount !== undefined && row.cardCount > 0 && learnedPercent !== undefined
  return (
    <li data-part={part} className="flex min-h-18 items-center gap-3 py-3 first:pt-0 last:pb-0 md:gap-3.5">
      <DeckCoverThumb size={isMobile ? 'sm' : 'md'} kind={row.isFolder ? 'folder' : 'deck'} cardCount={row.cardCount} part={`${part}/rlead/cv`} illustration={{ key: row.illustrationKey, seed: row.id }} />
      <div data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-1">
        <AppLink
          to="/decks/$deckId"
          params={{ deckId: row.id }}
          data-part={`${part}/rb/tt`}
          className="-my-2 flex min-h-11 min-w-0 items-center py-2 type-item text-foreground hover:text-link hover:underline"
        >
          <span data-free-name="" className="line-clamp-2">
            {row.name}
          </span>
        </AppLink>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {showPair ? (
            <span className="shrink-0 whitespace-nowrap rounded-md bg-chip px-1.5 py-0.5 type-meta text-muted-foreground">
              {row.pair}
            </span>
          ) : null}
          <span data-part={`${part}/rb/st`} className="type-meta text-muted-foreground">
            {counts}
          </span>
        </div>
        {showProgress ? (
          <Progress
            value={clampPercent(learnedPercent)}
            secondaryValue={row.inProgressPercent === undefined ? undefined : clampPercent(row.inProgressPercent)}
            size="sm"
            aria-label={t('deck.cover.learned', { percent: learnedPercent })}
            className="max-w-44"
          />
        ) : null}
      </div>
      <AppLink
        {...row.target}
        data-part={`${part}/end/btn`}
        aria-label={t(kind === 'review' ? 'today.reviewName' : 'today.learnName', { name: row.name })}
        className={buttonVariants({ variant: kind === 'review' ? 'outline' : 'secondary', size: 'sm', className: 'shrink-0' })}
      >
        <span data-part={`${part}/end/btn/span`}>{t(kind === 'review' ? 'today.row.review' : 'today.row.learn')}</span>
      </AppLink>
    </li>
  )
}
