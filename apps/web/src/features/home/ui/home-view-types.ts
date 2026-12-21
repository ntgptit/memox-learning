import type { ContinueReadingEbook } from '@/features/ebooks'
import type { HomeWeekDay, StudyStreak } from '@/features/stats'
import type { ContinueReadingStory } from '@/features/stories'

import type { HomeCuratedState, HomeStudyingDeck } from '../domain/home-blocks'
import type { HomeExamRow } from '../domain/home-exam-rows'
import type { GreetingKind } from '../domain/home-greeting'
import type { HomeLink } from '../domain/home-links'
import type { HomeNext } from '../domain/home-plan'
import type { HomeReadingItem } from '../domain/home-reading-items'
import type { HomeClassTicket, HomeLearned } from '../screens/home-model'

export interface HomeSlide {
  next: HomeNext
  link: HomeLink
  what: `home.next.${HomeNext['kind']}.what`
}

export interface HomeToday {
  done: number
  total: number
  percent: number | null
}

export interface HomeProgress {
  learned: HomeLearned
  streak: Pick<StudyStreak, 'current' | 'longest' | 'week'>
  weekLearned: number
  weekDays: readonly HomeWeekDay[]
}

export interface HomeReadingStory extends ContinueReadingStory {
  image?: string
  notStarted?: boolean
}

export interface HomeReadingEbook extends ContinueReadingEbook {
  image?: string
  notStarted?: boolean
}

export type HomeReadingEntry = HomeReadingItem<HomeReadingStory, HomeReadingEbook>

export interface HomeViewData {
  status: 'loading' | 'error' | 'ready'
  greeting: { kind: GreetingKind; name: string | null }
  today: HomeToday | null
  progress: HomeProgress | null
  slides: HomeSlide[]
  classes: HomeClassTicket[] | null
  studying: HomeStudyingDeck[]
  coverTerms: ReadonlyMap<string, readonly string[]> | null
  reading: HomeReadingStory[]
  readingEbooks?: HomeReadingEbook[]
  readingItems?: HomeReadingEntry[]
  exam: HomeExamRow[] | null
  curated: HomeCuratedState
  onCuratedNear: () => void
}

export interface HomeViewProps {
  data: HomeViewData
}
