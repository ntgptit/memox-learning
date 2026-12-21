import { ChevronLeftIcon } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import { ALL_PAIRS, STATS_PERIODS, type StatsPeriod } from '../domain/stats-period'

import { MasteryLevelRows } from './mastery-level-rows'
import { STATS_BACK_LINK, STATS_BENTO_CARD, STATS_BENTO_TRAY, STATS_PAGE_SHELL, StatsFramedLoading, StatsStageFrame } from './stats-blocks'
import { StatsFigures } from './stats-figures'
import { StatsLinks } from './stats-links'
import type { StatsViewProps } from './stats-types'
import { StudyTimeChart } from './study-time-chart'

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)

function PairFilter({ pairs, pair, onPairChange }: { pairs: readonly { value: string; label: string }[]; pair: string; onPairChange: (pair: string) => void }) {
  const t = useT()
  const items = [{ value: ALL_PAIRS, label: t('stats.allPairs') }, ...pairs]
  return (
    <Select items={items} value={pair} onValueChange={(value: string | null) => onPairChange(value ?? ALL_PAIRS)}>
      <SelectTrigger size="sm" aria-label={t('stats.pair')} className="w-full md:w-auto md:min-w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

export function StatsView({ status, model, period, onPeriodChange, pair, onPairChange }: StatsViewProps) {
  const t = useT()
  const ready = status === 'ready' && model !== null
  const hasPairs = ready && model.pairs.length > 0
  const tray = ready ? (
    <div data-part="ph" data-filter-bar="" className={cn(STATS_BENTO_TRAY, 'flex flex-col gap-3 md:flex-row md:items-center md:justify-between', !hasPairs && 'md:w-fit')}>
      <div className="-my-1 w-full scrollbar-none overflow-x-auto py-1 md:w-auto">
        <Tabs value={period} onValueChange={(value: StatsPeriod) => onPeriodChange(value)} data-part="ph/scrollx" className="w-full md:w-auto">
          <TabsList aria-label={t('stats.period')} data-part="ph/scrollx/seg" className="grid w-full grid-cols-4 large-type:max-md:inline-flex large-type:max-md:w-fit md:inline-flex md:w-fit">
            {STATS_PERIODS.map((option, index) => (
              <TabsTrigger key={option} value={option} data-part={`ph/scrollx/seg/${nth('a', index)}`} className="px-2 md:px-4">
                {t('stats.weeks', { count: option })}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {hasPairs ? <PairFilter pairs={model.pairs} pair={pair} onPairChange={onPairChange} /> : null}
    </div>
  ) : null

  return (
    <div className={STATS_PAGE_SHELL}>
      <StatsStageFrame tray={tray}>
        <div className="flex flex-col md:gap-6">
          <div className="flex flex-col gap-2">
            <AppLink to="/study" data-part="more" className={STATS_BACK_LINK}>
              <ChevronLeftIcon aria-hidden="true" data-part="more/i" className="size-4" />
              {t('nav.area.study')}
            </AppLink>
            <h1 data-part="ph/h1" className="type-display text-foreground max-md:sr-only">
              {t('nav.area.progress')}
            </h1>
          </div>
          {ready ? <StatsFigures figures={model.figures} period={period} /> : null}
        </div>
      </StatsStageFrame>
      {status === 'error' ? (
        <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
          <div className={STATS_BENTO_CARD}>
            <Alert variant="destructive">
              <AlertDescription>{t('stats.failed')}</AlertDescription>
            </Alert>
          </div>
        </div>
      ) : !ready ? (
        <StatsFramedLoading label={t('common.loading')} blocks="stats" />
      ) : (
        <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
          <StudyTimeChart chart={model.chart} />
          <div data-part="sec-2" className="min-w-0">
            <div data-part="sec-2/g2" className="grid gap-6 lg:grid-cols-2 lg:*:last:odd:col-span-2">
              {model.mastery === null ? null : <MasteryLevelRows mastery={model.mastery} />}
              <StatsLinks streak={model.streak} exams={model.exams} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
