import type { StudyStreak, TodayProgress } from '@/features/stats'
import type { RouteTarget } from '@/shared/hooks/use-href'

import type { TodayStreakNote } from '../screens/today-model'

export type TodayTarget = RouteTarget

export interface TodayRow {
  id: string
  name: string
  dueCount: number
  newCount: number
  target: TodayTarget
  illustrationKey?: number | null
  pair?: string | null
  cardCount?: number
  isFolder?: boolean
  learnedPercent?: number
  inProgressPercent?: number
}

export interface TodayAllAction {
  count: number
  pair: string | null
  target: TodayTarget
}

export type TodayLists =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; due: TodayRow[]; fresh: TodayRow[]; dueTotal: number; newTotal: number; reviewAll: TodayAllAction | null; learnAll: TodayAllAction | null }

export interface TodayPanel {
  progress: TodayProgress
  streak: StudyStreak
  note: TodayStreakNote
  latest: { isToday: boolean; day: string; elapsed: string; cards: number } | null
}

export interface TodayViewProps {
  dateLabel: string
  lists: TodayLists
  panel: TodayPanel | 'unavailable' | null
}
