import type { StatsPeriod } from '../domain/stats-period'
import type { StatsModel } from '../screens/stats-model'

export interface StatsViewProps {
  status: 'loading' | 'error' | 'ready'
  model: StatsModel | null
  period: StatsPeriod
  onPeriodChange: (period: StatsPeriod) => void
  pair: string
  onPairChange: (pair: string) => void
}
