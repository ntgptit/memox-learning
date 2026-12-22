import type { CSSProperties } from 'react'
import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'
import { SectionSurface } from '@/shared/ui'

import type { AssignmentInsights, ScoreBandId } from '../domain/assignment-insights'

const BAND_LABEL: Record<ScoreBandId, 'class.results.bandHigh' | 'class.results.bandGood' | 'class.results.bandFair' | 'class.results.bandLow'> = {
  high: 'class.results.bandHigh',
  good: 'class.results.bandGood',
  fair: 'class.results.bandFair',
  low: 'class.results.bandLow',
}

function fillStyle(share: number): CSSProperties {
  const percent = Math.round(Math.min(1, Math.max(0, share)) * 1000) / 10
  return { '--fill': `${percent}%` } as CSSProperties
}

function Stat({ value, label, part }: { value: number; label: string; part: string }) {
  const { formatNumber } = useIntl()
  return (
    <div data-part={part} className="flex min-w-0 flex-col gap-1">
      <span className="type-stat text-foreground tabular-nums">{formatNumber(value)}</span>
      <span className="block type-meta text-muted-foreground first-letter:uppercase">{label}</span>
    </div>
  )
}

export interface AssignmentInsightsPanelProps {
  stats: { done: number; pending: number; notStarted: number; total: number }
  insights: AssignmentInsights
}

export function AssignmentInsightsPanel({ stats, insights }: AssignmentInsightsPanelProps) {
  const t = useT()
  const { formatNumber } = useIntl()
  const submissionPercent = formatNumber(insights.submissionShare, { style: 'percent' })
  const averageText =
    insights.averageScore !== null
      ? `${formatNumber(insights.averageScore.total, { maximumFractionDigits: 1 })} / ${formatNumber(insights.averageScore.max)}`
      : insights.averagePercent !== null
        ? formatNumber(insights.averagePercent / 100, { style: 'percent' })
        : null
  return (
    <section data-part="stats" aria-label={t('class.results.stats')} className="grid min-w-0 gap-4 lg:grid-cols-12 lg:gap-6">
      <SectionSurface surface="tray" className="@container h-full p-5 md:p-6 lg:col-span-5">
        <div className="flex h-full min-w-0 flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="type-label text-muted-foreground">{t('class.results.submissionRate')}</span>
              <span className="type-meta text-muted-foreground tabular-nums">
                {formatNumber(stats.done)} / {formatNumber(stats.total)}
              </span>
            </div>
            <p className="type-title text-foreground tabular-nums">{submissionPercent}</p>
            <span aria-hidden="true" className="relative block h-2 w-full overflow-hidden rounded-full bg-rail">
              {insights.submissionShare <= 0 ? null : <span style={fillStyle(insights.submissionShare)} className="absolute inset-y-0 left-0 w-(--fill) rounded-full bg-rail-fill" />}
            </span>
          </div>
          <div className="flex flex-wrap justify-between gap-x-6 gap-y-3 border-t border-border pt-4">
            <Stat part="stats/done" value={stats.done} label={t('class.results.done')} />
            <Stat part="stats/pending" value={stats.pending} label={t('class.results.pendingStat')} />
            <Stat part="stats/not" value={stats.notStarted} label={t('class.results.notStarted')} />
          </div>
        </div>
      </SectionSurface>
      <SectionSurface surface="tray" className="@container h-full p-5 md:p-6 lg:col-span-7">
        <div className="flex h-full min-w-0 flex-col justify-between gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="type-label text-muted-foreground">{t('class.results.scoreDistribution')}</span>
            {averageText === null ? null : (
              <span className="type-meta text-muted-foreground tabular-nums">
                {t('class.results.average')}: <strong className="text-foreground">{averageText}</strong>
              </span>
            )}
          </div>
          {insights.scoredCount === 0 ? (
            <p className="type-body text-muted-foreground">{t('class.results.noScores')}</p>
          ) : (
            <>
              <ul className="flex flex-col gap-3">
                {insights.bands.map((band) => (
                  <li key={band.id} className="flex items-center gap-3">
                    <span className="min-w-20 shrink-0 whitespace-nowrap type-meta text-muted-foreground tabular-nums large-type:min-w-28">{t(BAND_LABEL[band.id])}</span>
                    <span aria-hidden="true" className="relative block h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-rail">
                      {band.share <= 0 ? null : <span style={fillStyle(band.share)} className="absolute inset-y-0 left-0 w-(--fill) rounded-full bg-rail-fill" />}
                    </span>
                    <span className="w-8 shrink-0 text-right type-label text-foreground tabular-nums">{formatNumber(band.count)}</span>
                  </li>
                ))}
              </ul>
              {insights.highest !== null && insights.lowest !== null ? (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-border pt-4 type-meta text-muted-foreground tabular-nums">
                  <span>{`${t('class.results.highest')}: ${formatNumber(insights.highest.total)} / ${formatNumber(insights.highest.max)}`}</span>
                  <span>{`${t('class.results.lowest')}: ${formatNumber(insights.lowest.total)} / ${formatNumber(insights.lowest.max)}`}</span>
                </div>
              ) : null}
            </>
          )}
        </div>
      </SectionSurface>
    </section>
  )
}
