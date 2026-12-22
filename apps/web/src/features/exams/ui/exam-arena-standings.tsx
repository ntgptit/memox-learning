import { motion, useReducedMotion } from 'motion/react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { SectionSurface } from '@/shared/ui'

import type { ArenaStandings } from '../data/exam-arena'
import type { PercentileSummary } from '../domain/exam-arena'
import { formatClock } from '../domain/exam-clock'

import { ExamLoadError, ExamRowsSkeleton } from './exam-blocks'

export interface ExamArenaStandingsProps {
  standingsStatus: 'idle' | 'loading' | 'error' | 'ready'
  standings: ArenaStandings | null
  summary: PercentileSummary | null
  online: boolean
  onRetry: () => void
}

function formatDurationMs(ms: number | null): string {
  return ms === null || ms <= 0 ? '—' : formatClock(ms)
}

export function ExamArenaStandings({ standingsStatus, standings, summary, online, onRetry }: ExamArenaStandingsProps) {
  const t = useT()
  const reduced = useReducedMotion()

  if (standingsStatus === 'loading' || standingsStatus === 'idle') {
    return (
      <SectionSurface className="p-5 md:p-6">
        <ExamRowsSkeleton rows={3} label={t('common.loading')} />
      </SectionSurface>
    )
  }
  if (standingsStatus === 'error' || standings === null) {
    return (
      <SectionSurface className="p-5 md:p-6">
        <ExamLoadError title="exam.arena.errorTitle" online={online} onRetry={onRetry} />
      </SectionSurface>
    )
  }

  const maxCount = Math.max(1, ...standings.histogram.map((bucket) => bucket.count))
  const myScore = standings.myEntry?.totalScore ?? null

  return (
    <SectionSurface as="section" aria-labelledby="arena-standings-title" className="flex min-w-0 flex-col gap-6 p-4 sm:p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="arena-standings-title" className="type-item text-foreground md:type-heading">
          {t('exam.arena.standingsTitle')}
        </h2>
        {summary === null ? null : (
          <div className="flex flex-wrap items-center gap-2">
            {standings.submittedCount <= 1 ? (
              <Badge variant="accent">
                {t('exam.arena.certRank', { rank: standings.myRank ?? 1, total: Math.max(1, standings.submittedCount) })}
              </Badge>
            ) : summary.percentile >= 100 ? (
              <>
                <Badge variant="accent">
                  {t('exam.arena.certRank', { rank: standings.myRank ?? 1, total: standings.submittedCount })}
                </Badge>
                <span className="type-label text-link">{t('exam.arena.leaderLabel')}</span>
              </>
            ) : (
              <>
                <Badge variant="accent">{t('exam.arena.topBand', { percent: summary.topPercent })}</Badge>
                <span className="type-label text-link">{t('exam.arena.higherThan', { percent: summary.percentile })}</span>
              </>
            )}
          </div>
        )}
      </div>

      {standings.submittedCount === 0 ? (
        <p className="type-body text-muted-foreground">{t('exam.arena.standingsEmpty')}</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-surface-tint p-4">
              <span className="block type-meta text-muted-foreground">{t('exam.arena.avgScore')}</span>
              <span className="mt-1 block type-heading text-foreground tabular-nums">{standings.averageScore ?? '—'}</span>
            </div>
            <div className="rounded-2xl border border-border bg-surface-tint p-4">
              <span className="block type-meta text-muted-foreground">{t('exam.arena.topScore')}</span>
              <span className="mt-1 block type-heading text-foreground tabular-nums">{standings.topScore ?? '—'}</span>
            </div>
            <div className="rounded-2xl border border-border bg-surface-tint p-4">
              <span className="block type-meta text-muted-foreground">{t('exam.arena.totalSubmitted')}</span>
              <span className="mt-1 block type-heading text-foreground tabular-nums">{standings.submittedCount}</span>
            </div>
          </div>

          {standings.histogram.length > 0 ? (
            <div className="flex flex-col gap-3">
              <h3 className="type-item text-foreground">{t('exam.arena.histogramTitle')}</h3>
              <ul aria-label={t('exam.arena.histogramAria')} className="flex flex-col gap-2">
                {standings.histogram.map((bucket) => {
                  const ratio = bucket.count / maxCount
                  const isMine = myScore !== null && myScore >= bucket.from && myScore <= bucket.to
                  return (
                    <li key={`${bucket.from}-${bucket.to}`} className="grid grid-cols-12 items-center gap-3">
                      <span className={cn('col-span-3 type-meta tabular-nums', isMine ? 'text-link' : 'text-muted-foreground')}>
                        {bucket.from}–{bucket.to}
                      </span>
                      <div className="col-span-7 h-5 overflow-hidden rounded-full bg-rail">
                        <motion.div
                          initial={reduced ? false : { scaleX: 0 }}
                          animate={{ scaleX: Math.max(bucket.count > 0 ? 0.04 : 0, ratio) }}
                          transition={{ duration: reduced ? 0 : 0.35, ease: 'easeOut' }}
                          className={cn('h-full w-full origin-left rounded-full', isMine ? 'bg-primary' : 'bg-rail-fill/60')}
                        />
                      </div>
                      <span className="col-span-2 text-right type-meta text-foreground tabular-nums">{bucket.count}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null}

          {standings.leaderboard.length > 0 ? (
            <div className="flex flex-col gap-3">
              <h3 className="type-item text-foreground">{t('exam.arena.leaderboardTitle')}</h3>
              <ol className="flex flex-col gap-2">
                {standings.leaderboard.map((row) => (
                  <li
                    key={`${row.rank}-${row.displayName ?? 'anon'}-${row.totalScore}`}
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3',
                      row.isMe ? 'border-primary bg-surface-tint' : 'border-border bg-card',
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="w-8 shrink-0 type-label text-muted-foreground tabular-nums">#{row.rank}</span>
                      {row.displayName === null ? (
                        <span className="min-w-0 truncate type-item text-foreground">{t('exam.arena.anonymousName')}</span>
                      ) : (
                        <span data-free-name="" className="min-w-0 truncate type-item text-foreground">{row.displayName}</span>
                      )}
                      {row.isMe ? <Badge variant="accent" className="shrink-0">{t('exam.arena.meBadge')}</Badge> : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-4 tabular-nums">
                      <span className="type-meta text-muted-foreground">{formatDurationMs(row.durationMs)}</span>
                      <span className="type-item text-foreground">
                        {row.totalScore}
                        {row.maxScore === null ? '' : `/${row.maxScore}`}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </>
      )}
    </SectionSurface>
  )
}
