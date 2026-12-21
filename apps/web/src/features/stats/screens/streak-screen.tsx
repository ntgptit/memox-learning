import { StreakView } from '../ui/streak-view'
import { useStreakPage } from './use-streak-page'

export function StreakScreen() {
  return <StreakView {...useStreakPage()} />
}
