import { ChevronLeftIcon } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, BentoGrid, SectionSurface, StagePageShell } from '@/shared/ui'

import { ALL_PAIRS, STATS_PERIODS, type StatsPeriod } from '../domain/stats-period'

import { MasteryLevelRows } from './mastery-level-rows'
import { STATS_BACK_LINK } from './stats-blocks'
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
    <SectionSurface
      surface="tray"
      data-part="ph"
      data-filter-bar=""
      className={cn('flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between md:p-5', !hasPairs && 'md:w-fit')}
    >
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
    </SectionSurface>
  ) : status === 'loading' ? (
    <SectionSurface surface="tray" aria-hidden="true" className="p-4 md:w-80 md:p-5">
      <Skeleton className="h-9 w-full" />
    </SectionSurface>
  ) : null

  const band = (
    <div className="flex flex-col gap-0 md:gap-6">
      <div className="flex flex-col gap-0 md:gap-2">
        <AppLink to="/study" data-part="more" className={STATS_BACK_LINK}>
          <ChevronLeftIcon aria-hidden="true" data-part="more/i" className="size-4" />
          {t('nav.area.study')}
        </AppLink>
        <h1 data-part="ph/h1" className="type-display text-foreground max-md:sr-only">
          {t('nav.area.progress')}
        </h1>
      </div>
      {ready ? (
        <StatsFigures figures={model.figures} period={period} />
      ) : status === 'loading' ? (
        <div aria-hidden="true" className="grid grid-cols-2 gap-2.5 md:gap-4 lg:grid-cols-4">
          <Skeleton className="h-18 w-full" />
          <Skeleton className="h-18 w-full" />
          <Skeleton className="h-18 w-full" />
          <Skeleton className="h-18 w-full" />
        </div>
      ) : null}
    </div>
  )

  return (
    <StagePageShell
      launchState={status}
      band={band}
      bandClassName={tray !== null ? 'px-4 pt-4 pb-10 md:px-10 md:pt-8 md:pb-16' : 'px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-8'}
      tray={tray}
      bodyClassName="gap-6 pt-6 md:pt-8"
    >
      {status === 'error' ? (
        <SectionSurface className="p-5 md:p-6">
          <Alert variant="destructive">
            <AlertDescription>{t('stats.failed')}</AlertDescription>
          </Alert>
        </SectionSurface>
      ) : !ready ? (
        <div aria-busy="true" className="flex flex-col gap-6">
          <p role="status" className="sr-only type-meta">
            {t('common.loading')}
          </p>
          <SectionSurface className="flex flex-col gap-4 p-5 md:p-6">
            <Skeleton aria-hidden="true" className="h-6 w-48" />
            <Skeleton aria-hidden="true" className="h-44 w-full" />
          </SectionSurface>
          <BentoGrid columns={2}>
            <SectionSurface className="flex flex-col gap-3 p-5 md:p-6">
              <Skeleton aria-hidden="true" className="h-6 w-44" />
              <Skeleton aria-hidden="true" className="h-48 w-full" />
            </SectionSurface>
            <SectionSurface className="flex flex-col gap-3 p-5 md:p-6">
              <Skeleton aria-hidden="true" className="h-6 w-36" />
              <Skeleton aria-hidden="true" className="h-48 w-full" />
            </SectionSurface>
          </BentoGrid>
        </div>
      ) : (
        <>
          <StudyTimeChart chart={model.chart} />
          <div data-part="sec-2" className="min-w-0">
            <BentoGrid columns={2} stretchOddLast part="sec-2/g2">
              {model.mastery === null ? null : <MasteryLevelRows mastery={model.mastery} />}
              <StatsLinks streak={model.streak} exams={model.exams} />
            </BentoGrid>
          </div>
        </>
      )}
    </StagePageShell>
  )
}
