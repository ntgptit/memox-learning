import { useNavigate } from '@tanstack/react-router'
import { BookOpenIcon, BookTextIcon, ClipboardListIcon, FolderPlusIcon, LayersIcon, MoonIcon, RotateCcwIcon, SearchIcon, SparklesIcon, SunIcon, UsersIcon } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

import { useDueTotal } from '@/features/study'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import { CommandPalette, type CommandPaletteGroup, type CommandPaletteItem } from '@/shared/ui/app/command-palette'

import {
  buildPaletteEbookEntries,
  EMPTY_PALETTE_SNAPSHOT,
  filterPaletteEntries,
  PALETTE_EBOOK_KEYWORDS,
  PALETTE_TABLES,
  paletteEbookSubtitle,
  readPaletteSnapshot,
} from './command-palette-index'
import { PaletteClassesSync, usePaletteClassesState, usePaletteUserId } from './use-palette-classes'
import { PaletteEbooksSync, usePaletteEbooksState } from './use-palette-ebooks'
import { useThemeToggle } from './use-toggle-theme'

const DEFAULT_DECK_LIMIT = 4
const SEARCH_DECK_LIMIT = 5
const SEARCH_CARD_LIMIT = 6
const SEARCH_EXAM_LIMIT = 4
const SEARCH_EBOOK_LIMIT = 4
const SEARCH_STORY_LIMIT = 4
const SEARCH_CLASS_LIMIT = 4

export function LearnerCommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useT()
  const navigate = useNavigate()
  const rawDatabase = useLocalDatabase()
  const activeDatabase = open ? rawDatabase : null
  const [query, setQuery] = useState('')
  const ebookKeywords = `${t('nav.command.group.ebooks')} ${t('nav.ebooks')}`
  const readSnapshot = useCallback(
    (database: LocalDatabase) => readPaletteSnapshot(database, { ebookKeywords }),
    [ebookKeywords],
  )
  const snapshotRead = useLiveRead(activeDatabase, readSnapshot, PALETTE_TABLES, 200, ebookKeywords, 'command-palette-snapshot')
  const snapshot = snapshotRead.status === 'ready' ? snapshotRead.data : EMPTY_PALETTE_SNAPSHOT
  const dueTotal = useDueTotal(activeDatabase)
  const userId = usePaletteUserId()
  const { classes: cachedClasses, sync: syncClasses } = usePaletteClassesState(userId)
  const { ebooks: cachedOnlineEbooks, sync: syncOnlineEbooks } = usePaletteEbooksState()
  const { isDark, toggle: toggleTheme } = useThemeToggle()
  const trimmed = query.trim()

  const onlineEbookEntries = useMemo(
    () => buildPaletteEbookEntries(cachedOnlineEbooks, ebookKeywords),
    [cachedOnlineEbooks, ebookKeywords],
  )
  const availableEbooks = snapshot.ebooks.length > 0 ? snapshot.ebooks : onlineEbookEntries
  const shouldSyncOnlineEbooks = open && (activeDatabase === null || (snapshotRead.status !== 'loading' && snapshot.ebooks.length === 0))

  const openFullSearch = () => void navigate({ to: '/search', search: trimmed === '' ? {} : { q: trimmed } })

  const groups = useMemo<readonly CommandPaletteGroup[]>(() => {
    const out: CommandPaletteGroup[] = []

    const rawActions: { id: string; item: CommandPaletteItem; keywords: string }[] = [
      {
        id: 'review-due',
        keywords: `${t('nav.command.action.reviewDue')} review study today`,
        item: {
          id: 'action-review-due',
          label: t('nav.command.action.reviewDue'),
          subtitle: dueTotal > 0 ? t('nav.command.action.reviewDueCount', { count: dueTotal }) : t('nav.area.study'),
          badge: dueTotal > 0 ? String(dueTotal) : undefined,
          tone: 'accent',
          icon: RotateCcwIcon,
          onSelect: () => void navigate({ to: '/study/today' }),
        },
      },
      {
        id: 'create-deck',
        keywords: `${t('nav.command.action.createDeck')} new deck bo the`,
        item: {
          id: 'action-create-deck',
          label: t('nav.command.action.createDeck'),
          tone: 'vocab',
          icon: FolderPlusIcon,
          onSelect: () => void navigate({ to: '/decks/new' }),
        },
      },
      {
        id: 'open-ebooks',
        keywords: `${t('nav.command.action.openEbooks')} ${ebookKeywords} ${PALETTE_EBOOK_KEYWORDS}`,
        item: {
          id: 'action-open-ebooks',
          label: t('nav.command.action.openEbooks'),
          tone: 'story',
          icon: BookTextIcon,
          onSelect: () => void navigate({ to: '/ebooks' }),
        },
      },
      {
        id: 'toggle-theme',
        keywords: `${t(isDark ? 'nav.command.action.switchLight' : 'nav.command.action.switchDark')} theme dark light toi sang giao dien`,
        item: {
          id: 'action-toggle-theme',
          label: t(isDark ? 'nav.command.action.switchLight' : 'nav.command.action.switchDark'),
          tone: 'secondary',
          icon: isDark ? SunIcon : MoonIcon,
          onSelect: toggleTheme,
        },
      },
      {
        id: 'full-search',
        keywords: `${t('nav.command.action.fullSearch')} search tim kiem`,
        item: {
          id: 'action-full-search',
          label: trimmed === '' ? t('nav.command.action.fullSearch') : t('nav.command.action.fullSearchQuery', { query: trimmed }),
          tone: 'secondary',
          icon: SearchIcon,
          onSelect: () => void navigate({ to: '/search', search: trimmed === '' ? {} : { q: trimmed } }),
        },
      },
    ]

    const matchedActions = trimmed === '' ? rawActions : filterPaletteEntries(rawActions, trimmed, (entry) => entry.keywords, rawActions.length)
    const actionItems = matchedActions.map((entry) => entry.item)

    const decks = filterPaletteEntries(snapshot.decks, trimmed, (deck) => deck.searchText, trimmed === '' ? DEFAULT_DECK_LIMIT : SEARCH_DECK_LIMIT)
    if (decks.length > 0) {
      out.push({
        id: 'decks',
        label: t('nav.command.group.decks'),
        items: decks.map((deck) => ({
          id: `deck-${deck.id}`,
          label: deck.name,
          tone: 'vocab',
          icon: LayersIcon,
          onSelect: () => void navigate({ to: '/decks/$deckId', params: { deckId: deck.id } }),
        })),
      })
    }

    const ebooks = filterPaletteEntries(availableEbooks, trimmed, (ebook) => ebook.searchText, trimmed === '' ? 2 : SEARCH_EBOOK_LIMIT)
    if (ebooks.length > 0) {
      out.push({
        id: 'ebooks',
        label: t('nav.command.group.ebooks'),
        items: ebooks.map((ebook) => {
          const seriesSubtitle = ebook.level !== '' ? paletteEbookSubtitle(ebook.title, ebook.seriesTitle, '') : ebook.subtitle
          const chapterSubtitle =
            ebook.chapterCount !== null && ebook.chapterCount > 0
              ? t('ebooks.shelf.chapterCount', { count: ebook.chapterCount })
              : undefined
          return {
            id: `ebook-${ebook.id}`,
            label: ebook.title,
            subtitle: seriesSubtitle !== '' ? seriesSubtitle : chapterSubtitle,
            badge: ebook.level !== '' ? ebook.level : undefined,
            tone: 'story',
            icon: BookTextIcon,
            onSelect: () => void navigate({ to: '/ebooks/$ebookId', params: { ebookId: ebook.id } }),
          }
        }),
      })
    }

    const stories = filterPaletteEntries(snapshot.stories, trimmed, (story) => story.searchText, trimmed === '' ? 2 : SEARCH_STORY_LIMIT)
    if (stories.length > 0) {
      out.push({
        id: 'stories',
        label: t('nav.command.group.stories'),
        items: stories.map((story) => ({
          id: `story-${story.id}`,
          label: story.title,
          subtitle: story.description,
          tone: 'story',
          icon: BookOpenIcon,
          onSelect: () => void navigate({ to: '/stories/$storyId', params: { storyId: story.id } }),
        })),
      })
    }

    const exams = filterPaletteEntries(snapshot.exams, trimmed, (exam) => exam.searchText, trimmed === '' ? 2 : SEARCH_EXAM_LIMIT)
    if (exams.length > 0) {
      out.push({
        id: 'exams',
        label: t('nav.command.group.exams'),
        items: exams.map((exam) => ({
          id: `exam-${exam.examId}`,
          label: exam.title,
          subtitle: exam.formatName,
          tone: 'exam',
          icon: ClipboardListIcon,
          onSelect: () => void navigate({ to: '/exams/$examId', params: { examId: exam.examId } }),
        })),
      })
    }

    const activeClasses = cachedClasses.filter((item) => item.archivedAt === null)
    const classes = filterPaletteEntries(activeClasses, trimmed, (item) => `${item.name} ${item.teacherName ?? ''}`, trimmed === '' ? 2 : SEARCH_CLASS_LIMIT)
    if (classes.length > 0) {
      out.push({
        id: 'classes',
        label: t('nav.command.group.classes'),
        items: classes.map((item) => ({
          id: `class-${item.id}`,
          label: item.name,
          subtitle: item.teacherName ?? undefined,
          tone: 'class',
          icon: UsersIcon,
          onSelect: () => void navigate({ to: '/classes/$classId', params: { classId: item.id } }),
        })),
      })
    }

    if (trimmed !== '') {
      const cards = filterPaletteEntries(snapshot.cards, trimmed, (card) => card.searchText, SEARCH_CARD_LIMIT)
      if (cards.length > 0) {
        out.push({
          id: 'cards',
          label: t('nav.command.group.cards'),
          items: cards.map((card) => ({
            id: `card-${card.id}`,
            label: card.firstText || card.secondText,
            subtitle: [card.firstText !== '' ? card.secondText : '', card.deckName].filter((part) => part !== '').join(' · '),
            tone: 'vocab',
            icon: SparklesIcon,
            onSelect: () => void navigate({ to: '/decks/$deckId/cards/$cardId', params: { deckId: card.deckId, cardId: card.id } }),
          })),
        })
      }
    }

    const fullSearchEntry = rawActions.find((entry) => entry.id === 'full-search')
    if (trimmed !== '' && out.length > 0 && fullSearchEntry !== undefined && !actionItems.some((item) => item.id === fullSearchEntry.item.id)) {
      actionItems.push(fullSearchEntry.item)
    }

    if (actionItems.length > 0) {
      const actionGroup: CommandPaletteGroup = {
        id: 'actions',
        label: t('nav.command.group.actions'),
        items: actionItems,
      }
      if (trimmed === '') out.unshift(actionGroup)
      else out.push(actionGroup)
    }

    return out
  }, [availableEbooks, cachedClasses, dueTotal, ebookKeywords, isDark, navigate, snapshot, t, toggleTheme, trimmed])

  return (
    <>
      {open && userId !== '' ? <PaletteClassesSync userId={userId} onSync={syncClasses} /> : null}
      {shouldSyncOnlineEbooks ? <PaletteEbooksSync onSync={syncOnlineEbooks} /> : null}
      <CommandPalette
        open={open}
        onOpenChange={(next) => {
          if (!next) setQuery('')
          onOpenChange(next)
        }}
        query={query}
        onQueryChange={setQuery}
        title={t('nav.command.title')}
        description={t('nav.command.description')}
        placeholder={t('nav.command.placeholder')}
        emptyLabel={t('nav.command.empty')}
        emptyAction={
          trimmed === ''
            ? null
            : {
                label: t('nav.command.action.fullSearchQuery', { query: trimmed }),
                onSelect: openFullSearch,
              }
        }
        closeLabel={t('common.close')}
        clearLabel={t('nav.command.clear')}
        hints={{
          navigate: t('nav.command.hint.navigate'),
          select: t('nav.command.hint.select'),
          close: t('nav.command.hint.close'),
        }}
        groups={groups}
      />
    </>
  )
}
