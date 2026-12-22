import { useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { deckLearnedPercent, folderDeckIds, languagePairLabel, useDeckList, type DeckSummary, type DeckWithSummary } from '@/features/catalogue'
import { formatElapsedClock, LATEST_DAY_SUMMARY_TABLES, readCardsStudiedOnDay, readLatestDaySummary, readStudyStreak, STUDY_STREAK_TABLES, TODAY_CARDS_TABLES, todayProgress } from '@/features/stats'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { studyDayKey } from '@/shared/lib/dates'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { todayPlan, type TodayAction, type TodayDeck } from '../domain/today-plan'
import { TodayView } from '../ui/today-view'
import type { TodayAllAction, TodayLists, TodayPanel, TodayRow } from '../ui/today-view-types'
import { todayDecksOf, todayStreakNote } from './today-model'

const PANEL_TABLES = [...new Set([...STUDY_STREAK_TABLES, ...TODAY_CARDS_TABLES, ...LATEST_DAY_SUMMARY_TABLES])]

async function readPanel(database: SqlDatabase) {
  const now = new Date()
  const today = studyDayKey(now)
  const [streak, done, latest] = await Promise.all([readStudyStreak(database, now), readCardsStudiedOnDay(database, today), readLatestDaySummary(database)])
  return { today, streak, done, latest }
}

function inProgressPercentOf(summary: Pick<DeckSummary, 'learnedCount' | 'learningCount' | 'newCount'>): number {
  const touched = summary.learnedCount + summary.learningCount
  const total = touched + summary.newCount
  return total <= 0 ? 0 : Math.min(100, Math.round((touched * 100) / total))
}

function rowOf(
  deck: TodayDeck,
  mode: 'review' | 'learn',
  source: DeckWithSummary | undefined,
  codes: ReadonlyMap<number, string>,
  multiPair: boolean,
  isFolder: boolean,
): TodayRow {
  const summary = source?.summary
  const cardCount = summary?.cardCount
  const learnedPercent = summary === undefined ? undefined : deckLearnedPercent(summary)
  const inProgressPercent = summary === undefined ? undefined : inProgressPercentOf(summary)
  const pairLabel = multiPair ? languagePairLabel(codes, deck.firstLanguageId, deck.secondLanguageId) : ''
  return {
    id: deck.id,
    name: deck.name,
    dueCount: deck.dueCount,
    newCount: deck.newCount,
    target: mode === 'review' ? { to: '/decks/$deckId/review', params: { deckId: deck.id } } : { to: '/decks/$deckId/learn', params: { deckId: deck.id } },
    illustrationKey: source?.illustrationKey ?? null,
    pair: pairLabel === '' ? null : pairLabel,
    cardCount,
    isFolder,
    learnedPercent,
    inProgressPercent,
  }
}

function allOf(action: TodayAction | null, mode: 'review' | 'learn', codes: ReadonlyMap<number, string>): TodayAllAction | null {
  if (action === null) return null
  return {
    count: action.count,
    pair: action.isAll ? null : languagePairLabel(codes, action.firstLanguageId, action.secondLanguageId),
    target: { to: mode === 'review' ? '/decks/review' : '/decks/learn', search: { first: action.firstLanguageId, second: action.secondLanguageId } },
  }
}

export function TodayScreen() {
  const { locale, formatDate } = useIntl()
  const [openedAt] = useState(() => new Date())
  const database = useLocalDatabase()
  const list = useDeckList(database)
  const panelRead = useLiveRead(database, readPanel, PANEL_TABLES)

  const decks = useMemo(() => (list.status === 'ready' ? todayDecksOf(list.data.decks, locale) : null), [list, locale])

  const lists = useMemo((): TodayLists => {
    if (list.status === 'error') return { status: 'error' }
    if (list.status === 'loading' || decks === null) return { status: 'loading' }
    const codes = new Map(list.data.languages.map((language) => [Number(language.id), language.code]))
    const deckById = new Map(list.data.decks.map((deck) => [deck.id, deck]))
    const folderIds = folderDeckIds(list.data.decks, new Set(list.data.deckIdsWithCards))
    const plan = todayPlan(decks)
    const pairs = new Set([...plan.due, ...plan.fresh].map((deck) => `${deck.firstLanguageId}-${deck.secondLanguageId}`))
    const multiPair = pairs.size > 1
    return {
      status: 'ready',
      due: plan.due.map((deck) => rowOf(deck, 'review', deckById.get(deck.id), codes, multiPair, folderIds.has(deck.id))),
      fresh: plan.fresh.map((deck) => rowOf(deck, 'learn', deckById.get(deck.id), codes, multiPair, folderIds.has(deck.id))),
      dueTotal: plan.dueTotal,
      newTotal: plan.newTotal,
      reviewAll: allOf(plan.review, 'review', codes),
      learnAll: allOf(plan.learn, 'learn', codes),
    }
  }, [list, decks])

  const panel = useMemo((): TodayPanel | 'unavailable' | null => {
    if (panelRead.status === 'error') return 'unavailable'
    if (panelRead.status !== 'ready' || decks === null) return null
    const { today, streak, done, latest } = panelRead.data
    const due = decks.reduce((sum, deck) => sum + deck.dueCount, 0)
    const hasCards = list.status === 'ready' && list.data.decks.some((deck) => deck.summary.cardCount > 0)
    return {
      progress: todayProgress({ done, due, hasCards }),
      streak,
      note: todayStreakNote(streak),
      latest: latest === null ? null : { isToday: latest.day === today, day: latest.day, elapsed: formatElapsedClock(latest.totalMs), cards: latest.touchedCardCount },
    }
  }, [panelRead, decks, list])

  const dateLabel = formatDate(openedAt, { weekday: 'long', day: 'numeric', month: 'long' })
  return <TodayView dateLabel={dateLabel} lists={lists} panel={panel} />
}
