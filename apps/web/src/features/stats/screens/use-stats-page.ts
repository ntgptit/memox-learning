import { useMemo, useState } from 'react'

import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { readStats, STATS_TABLES } from '../data/stats-reader'
import { ALL_PAIRS, DEFAULT_STATS_PERIOD, type StatsPeriod } from '../domain/stats-period'
import type { StatsViewProps } from '../ui/stats-types'
import { pairValue, statsModel } from './stats-model'

export function useStatsPage(): StatsViewProps {
  const database = useLocalDatabase()
  const [period, setPeriod] = useState<StatsPeriod>(DEFAULT_STATS_PERIOD)
  const [pair, setPair] = useState<string>(ALL_PAIRS)
  const read = useLiveRead(database, (db: SqlDatabase) => readStats(db, { period, pair: pairValue(pair), today: new Date() }), STATS_TABLES, 50, `${period}:${pair}`)
  const model = useMemo(() => (read.status === 'ready' ? statsModel(read.data, period) : null), [read, period])
  return {
    status: read.status === 'error' ? 'error' : model === null ? 'loading' : 'ready',
    model,
    period,
    onPeriodChange: setPeriod,
    pair,
    onPairChange: setPair,
  }
}
