import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { DataTableFilter } from '@/shared/ui'

import type { LogsHistogram } from '../domain/logs-histogram'

const BAR_HEIGHT_STEPS = [
  'h-1',
  'h-2',
  'h-3',
  'h-4',
  'h-5',
  'h-6',
  'h-7',
  'h-8',
  'h-9',
  'h-10',
] as const

function barHeightClass(total: number, maxCount: number): string {
  if (total <= 0 || maxCount <= 0) return 'h-1'
  const index = Math.max(1, Math.min(BAR_HEIGHT_STEPS.length - 1, Math.round((total / maxCount) * (BAR_HEIGHT_STEPS.length - 1))))
  return BAR_HEIGHT_STEPS[index] ?? 'h-1'
}

export interface LogsHistogramStripProps {
  histogram: LogsHistogram
  selectedHour?: string | null
  onSelectHour?: (hourStart: string | null) => void
}

export function LogsHistogramStrip({ histogram, selectedHour = null, onSelectHour }: LogsHistogramStripProps) {
  const t = useT()
  const peak = histogram.peakIndex === null ? null : histogram.bars[histogram.peakIndex] ?? null
  const hourItems = [
    { value: null, label: t('admin.logs.hourAll') },
    ...histogram.bars.map((bar) => ({
      value: bar.hourStart,
      label: t('admin.logs.histogramBarLabel', { hour: bar.hourLabel, errors: bar.errors, warnings: bar.warnings }),
    })),
  ]

  const visualBars = (className?: string) => (
    <div aria-hidden={onSelectHour !== undefined ? 'true' : undefined} className={cn('flex h-11 items-end gap-1', className)}>
      {histogram.bars.map((bar, index) => {
        const total = bar.errors + bar.warnings
        const active = selectedHour === bar.hourStart
        const isPeak = histogram.peakIndex === index && total > 0
        const tone =
          bar.errors > 0
            ? 'bg-destructive'
            : bar.warnings > 0
              ? 'bg-pillar-award-foreground'
              : 'bg-rail'
        const label = t('admin.logs.histogramBarLabel', { hour: bar.hourLabel, errors: bar.errors, warnings: bar.warnings })
        return (
          <div
            key={bar.hourStart}
            title={label}
            className={cn(
              'flex h-full min-w-0 flex-1 items-end rounded-sm p-0.5',
              active && 'bg-accent ring-1 ring-primary',
            )}
          >
            <span
              className={cn(
                'block w-full rounded-sm transition-all',
                barHeightClass(total, histogram.maxCount),
                tone,
                isPeak && 'ring-1 ring-foreground/40',
              )}
            />
          </div>
        )
      })}
    </div>
  )

  return (
    <section
      aria-label={t('admin.logs.histogramTitle')}
      className="flex flex-col gap-2 rounded-2xl border border-border bg-surface-raised px-4 py-3 shadow-card-rest"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="type-label text-foreground">{t('admin.logs.histogramTitle')}</h2>
          <span className="type-meta tabular-nums text-muted-foreground">
            {t('admin.logs.histogramSummary', { errors: histogram.errors, warnings: histogram.warnings })}
          </span>
        </div>
        {peak !== null ? (
          <Badge variant={peak.errors > 0 ? 'destructive' : 'secondary'}>
            {t('admin.logs.histogramPeak', { hour: peak.hourLabel })}
          </Badge>
        ) : null}
      </div>

      {onSelectHour === undefined ? (
        visualBars()
      ) : (
        <>
          {visualBars('md:hidden')}
          <div className="md:hidden">
            <DataTableFilter
              label={t('admin.logs.hourFilter')}
              value={selectedHour}
              items={hourItems}
              onChange={(value) => onSelectHour(value)}
            />
          </div>
          <div role="group" aria-label={t('admin.logs.histogramTitle')} className="hidden items-end gap-1 md:flex">
            {histogram.bars.map((bar, index) => {
              const total = bar.errors + bar.warnings
              const active = selectedHour === bar.hourStart
              const isPeak = histogram.peakIndex === index && total > 0
              const tone =
                bar.errors > 0
                  ? 'bg-destructive'
                  : bar.warnings > 0
                    ? 'bg-pillar-award-foreground'
                    : 'bg-rail'
              const label = t('admin.logs.histogramBarLabel', { hour: bar.hourLabel, errors: bar.errors, warnings: bar.warnings })
              return (
                <Button
                  key={bar.hourStart}
                  type="button"
                  variant="day"
                  size="key"
                  data-selected={active || undefined}
                  aria-pressed={active}
                  aria-label={label}
                  title={label}
                  onClick={() => onSelectHour(active ? null : bar.hourStart)}
                  className="min-w-0 flex-1 flex-col items-stretch justify-end p-0.5"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'block w-full rounded-sm transition-all',
                      barHeightClass(total, histogram.maxCount),
                      tone,
                      isPeak && 'ring-1 ring-foreground/40',
                    )}
                  />
                </Button>
              )
            })}
          </div>
        </>
      )}

      <div className="flex items-center justify-between type-meta tabular-nums text-muted-foreground">
        <span>{histogram.bars[0]?.hourLabel ?? ''}</span>
        <span>{histogram.bars[12]?.hourLabel ?? ''}</span>
        <span>{histogram.bars[23]?.hourLabel ?? ''}</span>
      </div>
    </section>
  )
}
