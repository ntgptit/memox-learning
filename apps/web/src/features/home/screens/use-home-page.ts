import { useEffect, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { useDeckList } from '@/features/catalogue'
import { useMyAssignments, useMyClasses } from '@/features/classes'
import { listLibrary } from '@/features/curated'
import {
  CONTINUE_EBOOK_LIMIT,
  CONTINUE_EBOOK_TABLES,
  EBOOK_CATALOGUE_TABLES,
  fetchOnlineContinueEbooks,
  fetchOnlineEbookShelf,
  readContinueEbooks,
  readEbookShelf,
  reconcileContinueEbooks,
  type EbookSummary,
  type OnlineContinueEbooks,
} from '@/features/ebooks'
import { useExamHomeSamples, useExamHomeSummary } from '@/features/exams'
import { usePublishedMediaUrls } from '@/features/media'
import { useMyProfile } from '@/features/settings'
import { readCardsStudiedOnDay, readHomeWeekProgress, readStudyStreak, STUDY_STREAK_TABLES, TODAY_CARDS_TABLES, todayProgress, WEEK_LEARNED_TABLES } from '@/features/stats'
import { CONTINUE_READING_TABLES, readContinueReading, readStoryCatalogue, STORY_TABLES, type StorySummary } from '@/features/stories'
import { useResumableSession } from '@/features/study'
import { useFirstSyncDone } from '@/infrastructure/powersync/use-first-sync-done'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useChangeEpoch } from '@/shared/hooks/use-change-epoch'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { studyDayKey } from '@/shared/lib/dates'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { curatedPreview, type HomeCuratedState } from '../domain/home-blocks'
import { examRows } from '../domain/home-exam-rows'
import { greetingKind, greetingName } from '../domain/home-greeting'
import { examTilesFrom, homePlan } from '../domain/home-plan'
import { mergeReadingItems } from '../domain/home-reading-items'
import { useCoverTerms, useNextsWithCards } from '../hooks/use-home-cards'
import type { HomeReadingEbook, HomeReadingStory, HomeViewData } from '../ui/home-view-types'
import {
  attachInitialEbookSignatures,
  classTicketsOf,
  ebookSignatureKeyOf,
  freshEbookIdsForSnapshot,
  heroAssignmentOf,
  homeDecksOf,
  homeExamOf,
  homeStatusOf,
  languageCodesOf,
  nextLinkOf,
  nextWhatOf,
  parseEbookSignatures,
} from './home-model'

const REMOTE_WAIT_MS = 1500
const NO_READING: never[] = []

interface OnlineEbooksState {
  userId: string | null
  epoch: number
  signatures: ReadonlyMap<string, string> | null
  snapshot: OnlineContinueEbooks
}

const DAY_TABLES = [...new Set([...STUDY_STREAK_TABLES, ...TODAY_CARDS_TABLES, ...WEEK_LEARNED_TABLES])]

async function readDay(database: SqlDatabase) {
  const now = new Date()
  const [streak, done, week] = await Promise.all([readStudyStreak(database, now), readCardsStudiedOnDay(database, studyDayKey(now)), readHomeWeekProgress(database, now)])
  return { streak, done, weekLearned: week.total, weekDays: week.days }
}

const readReading = (database: SqlDatabase) => readContinueReading(database)
const readReadingEbooks = (database: SqlDatabase) => readContinueEbooks(database)
const readStories = (database: SqlDatabase) => readStoryCatalogue(database)
const readEbooks = (database: SqlDatabase) => readEbookShelf(database)

export function useHomePage(): HomeViewData {
  const { locale } = useIntl()
  const { state: auth } = useAuth()
  const { profile } = useMyProfile(auth.status === 'signedIn')
  const database = useLocalDatabase()
  const client = getSupabaseClient()
  const list = useDeckList(database)
  const day = useLiveRead(database, readDay, DAY_TABLES, undefined, null, 'home:day')
  const reading = useLiveRead(database, readReading, CONTINUE_READING_TABLES, undefined, null, 'home:reading')
  const storyCatalogue = useLiveRead(database, readStories, STORY_TABLES, undefined, null, 'home:stories')
  const ebooksRead = useLiveRead(database, readReadingEbooks, CONTINUE_EBOOK_TABLES, undefined, null, 'home:ebooks')
  const ebookShelf = useLiveRead(database, readEbooks, EBOOK_CATALOGUE_TABLES, undefined, null, 'home:ebook-shelf')
  const resume = useResumableSession(database, null)
  const examSummary = useExamHomeSummary()
  const examSamples = useExamHomeSamples()
  const classes = useMyClasses().state
  const assignments = useMyAssignments().state
  const [curatedWanted, setCuratedWanted] = useState(false)
  const [onlineEbooks, setOnlineEbooks] = useState<OnlineEbooksState | null>(null)
  const [onlineShelfBooks, setOnlineShelfBooks] = useState<readonly EbookSummary[]>(NO_READING)
  const networkOnline = useOnlineStatus()
  const library = useServerRead(listLibrary, 'the curated library for the home page', curatedWanted).state

  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), REMOTE_WAIT_MS)
    return () => clearTimeout(timer)
  }, [])
  const [hour] = useState(() => new Date().getHours())

  const codes = useMemo(() => languageCodesOf(list.status === 'ready' ? list.data.languages : []), [list])
  const decks = useMemo(() => (list.status === 'ready' ? homeDecksOf(list.data.decks, locale, codes, new Set(list.data.deckIdsWithCards)) : null), [list, locale, codes])
  const exam = useMemo(() => homeExamOf(examSummary, examSamples), [examSummary, examSamples])
  const myClasses = classes.status === 'ready' ? classes.value : null
  const myAssignments = assignments.status === 'ready' ? assignments.value : null
  const heroAssignment = useMemo(() => (myClasses === null || myAssignments === null ? null : heroAssignmentOf(myClasses, myAssignments)), [myClasses, myAssignments])
  const resumeInfo = resume.status === 'ready' ? resume.data : null

  const plan = useMemo(() => (decks === null ? null : homePlan(decks.roots, exam, resumeInfo, heroAssignment)), [decks, exam, resumeInfo, heroAssignment])
  const nexts = useNextsWithCards(database, plan?.nexts ?? null, decks?.dueCoverOf ?? noCover)
  const coverTerms = useCoverTerms(database, decks === null ? null : decks.studying.map((deck) => deck.id))
  const readingRows = reading.status === 'ready' ? reading.data : NO_READING
  const localEbookRows = ebooksRead.status === 'ready' ? ebooksRead.data : NO_READING
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null
  const ebookSignatureKey = useMemo(
    () => ebookSignatureKeyOf(ebooksRead.status === 'ready' ? ebooksRead.data : null),
    [ebooksRead],
  )
  const ebookEpoch = useChangeEpoch(ebookSignatureKey)
  const hydratedOnlineEbooks = attachInitialEbookSignatures(onlineEbooks, userId, ebookEpoch, ebookSignatureKey)
  if (hydratedOnlineEbooks !== onlineEbooks) setOnlineEbooks(hydratedOnlineEbooks)

  useEffect(() => {
    if (client === null || !networkOnline) return
    const controller = new AbortController()
    const signatures = ebookSignatureKey === null ? null : parseEbookSignatures(ebookSignatureKey)
    void fetchOnlineContinueEbooks(client, CONTINUE_EBOOK_LIMIT)
      .then((snapshot) => {
        if (!controller.signal.aborted) setOnlineEbooks({ userId, epoch: ebookEpoch, signatures, snapshot })
      })
      .catch(() => undefined)
    return () => {
      controller.abort()
    }
  }, [client, ebookEpoch, ebookSignatureKey, networkOnline, userId])

  useEffect(() => {
    if (client === null || !networkOnline) return
    const controller = new AbortController()
    void fetchOnlineEbookShelf(client)
      .then((shelf) => {
        if (!controller.signal.aborted) setOnlineShelfBooks(shelf.books)
      })
      .catch(() => undefined)
    return () => {
      controller.abort()
    }
  }, [client, networkOnline, userId])

  const onlineForUser = hydratedOnlineEbooks !== null && hydratedOnlineEbooks.userId === userId ? hydratedOnlineEbooks : null
  const activeEbookRows = useMemo(
    () =>
      reconcileContinueEbooks(localEbookRows, onlineForUser?.snapshot ?? null, {
        includeOnlineOnly: onlineForUser?.epoch === ebookEpoch,
        freshBookIds: freshEbookIdsForSnapshot(localEbookRows, onlineForUser?.signatures ?? null),
        limit: CONTINUE_EBOOK_LIMIT,
      }),
    [ebookEpoch, localEbookRows, onlineForUser],
  )
  const localShelfBooks = ebookShelf.status === 'ready' ? ebookShelf.data.books : NO_READING
  const ebookRows = useMemo(
    () => fillEbooks(activeEbookRows, localShelfBooks, onlineShelfBooks),
    [activeEbookRows, localShelfBooks, onlineShelfBooks],
  )
  const catalogueStories = storyCatalogue.status === 'ready' ? storyCatalogue.data.stories : NO_READING
  const allStoryRows = useMemo(
    () => fillStories(readingRows, catalogueStories, codes),
    [readingRows, catalogueStories, codes],
  )
  const storyCoverUrls = usePublishedMediaUrls(allStoryRows.map((story) => story.coverAssetId ?? null))
  const readingStories = useMemo(
    () =>
      allStoryRows.map((story) => {
        const image = story.coverAssetId ? storyCoverUrls[story.coverAssetId] : undefined
        return image === undefined ? story : { ...story, image }
      }),
    [allStoryRows, storyCoverUrls],
  )

  const ebookCoverUrls = usePublishedMediaUrls(ebookRows.map((book) => book.coverMediaId))

  const readingEbooks = useMemo(
    () =>
      ebookRows.map((book) => {
        const image = book.coverMediaId !== null ? ebookCoverUrls[book.coverMediaId] : undefined
        return image === undefined ? book : { ...book, image }
      }),
    [ebookRows, ebookCoverUrls],
  )
  const readingItems = useMemo(() => mergeReadingItems(readingStories, readingEbooks), [readingStories, readingEbooks])

  const firstSyncDone = useFirstSyncDone()
  const remoteSettled = waited || ((examSummary.status !== 'loading' || database === null) && classes.status !== 'loading' && assignments.status !== 'loading')
  const localSettled =
    list.status !== 'loading' &&
    day.status !== 'loading' &&
    reading.status !== 'loading' &&
    ebooksRead.status !== 'loading' &&
    resume.status !== 'loading' &&
    nexts !== null

  const curated = useMemo((): HomeCuratedState => {
    if (library.status === 'loading') return { status: 'loading' }
    if (library.status === 'error') return { status: 'error' }
    return { status: 'ready', decks: curatedPreview(library.value, (languageId) => codes.get(languageId) ?? '') }
  }, [library, codes])

  const user = auth.status === 'signedIn' ? auth.session.user : null
  const profileName = profile !== null && profile !== 'unavailable' ? profile.displayName : null
  const metaName = metadataName(user?.user_metadata)
  const preferredName = profileName?.trim() || metaName?.trim() || null
  return {
    status: homeStatusOf({ listFailed: list.status === 'error', settled: localSettled && remoteSettled, firstSyncDone, deckCount: decks?.roots.length ?? 0 }),
    greeting: { kind: greetingKind(hour), name: greetingName(preferredName, user?.email) },
    today: day.status === 'ready' && decks !== null ? todayFigure(day.data.done, decks.roots) : null,
    progress: day.status === 'ready' && decks !== null ? { learned: decks.learned, streak: day.data.streak, weekLearned: day.data.weekLearned, weekDays: day.data.weekDays } : null,
    slides: (nexts ?? []).map((next) => ({ next, link: nextLinkOf(next), what: nextWhatOf(next) })),
    classes: myClasses === null ? null : classTicketsOf(myClasses, myAssignments ?? []),
    studying: decks?.studying ?? [],
    coverTerms: coverTerms.status === 'ready' ? coverTerms.data : null,
    reading: readingStories,
    readingEbooks,
    readingItems,
    exam: exam === null || examTilesFrom(exam) === null ? null : examRows(exam),
    curated,
    onCuratedNear: () => setCuratedWanted(true),
  }
}

const noCover = () => null

function todayFigure(done: number, roots: readonly { dueCount: number }[]): { done: number; total: number; percent: number | null } {
  const progress = todayProgress({ done, due: roots.reduce((sum, deck) => sum + deck.dueCount, 0), hasCards: roots.length > 0 })
  return { done: progress.done, total: progress.total, percent: progress.percent }
}

function metadataName(metadata: Record<string, unknown> | undefined): string | null {
  if (!metadata) return null
  for (const key of ['display_name', 'username', 'full_name', 'name'] as const) {
    const value = metadata[key]
    if (typeof value === 'string' && value.trim() !== '') return value
  }
  return null
}

function fillEbooks(
  active: readonly HomeReadingEbook[],
  localBooks: readonly EbookSummary[],
  onlineBooks: readonly EbookSummary[],
): HomeReadingEbook[] {
  const seen = new Set(active.map((book) => book.ebookId))
  const extra: HomeReadingEbook[] = []
  for (const book of [...localBooks, ...onlineBooks]) {
    if (seen.has(book.id)) continue
    seen.add(book.id)
    extra.push({
      ebookId: book.id,
      title: book.title,
      seriesTitle: book.seriesTitle,
      level: book.level,
      coverMediaId: book.coverMediaId,
      chapterId: book.lastChapterId ?? '',
      chapterNumber: 1,
      chapterTitle: '',
      chapterCount: book.chapterCount,
      completionPct: 0,
      readAt: '',
      firstChapterId: null,
      isFinished: false,
      notStarted: true,
    })
  }
  return [...active, ...extra]
}

function fillStories(
  active: readonly HomeReadingStory[],
  stories: readonly StorySummary[],
  codes: ReadonlyMap<number, string>,
): HomeReadingStory[] {
  const seen = new Set(active.map((story) => story.storyId))
  const extra: HomeReadingStory[] = []
  for (const story of stories) {
    if (seen.has(story.id) || story.chapterCount <= 0) continue
    seen.add(story.id)
    extra.push({
      storyId: story.id,
      title: story.title,
      titleLang: codes.get(story.textLanguageId) ?? '',
      coverAssetId: story.coverAssetId,
      illustrationKey: story.illustrationKey,
      level: null,
      chapterId: '',
      chapterNumber: 1,
      chapterCount: story.chapterCount,
      percent: 0,
      isFinished: false,
      readAt: '',
      notStarted: true,
    })
  }
  return [...active, ...extra]
}
