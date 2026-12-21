import { StatsView } from '../ui/stats-view'
import { useStatsPage } from './use-stats-page'

export function StatsScreen() {
  return <StatsView {...useStatsPage()} />
}
