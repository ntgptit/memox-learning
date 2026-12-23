import { act, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../../tests/render'
import type { ReactElement } from 'react'
import { StoryReaderScreen } from './story-reader-screen'
import { StoryScreen } from './story-screen'
import { type TermCardProps } from '../ui/term-card'
import { type ReaderWordsProps } from '../ui/reader-words'
import { ReaderView } from '../ui/reader-view'
import { StoryPageView } from '../ui/story-page-view'
import { AddWordsDialog } from '../ui/add-words-dialog'

vi.mock('../ui/reader-view', () => ({ CHAPTER_COMMENTS_ID: 'story-chapter-comments', ReaderView: vi.fn(() => null) }))
vi.mock('../ui/story-page-view', () => ({ StoryPageView: vi.fn(() => null) }))
vi.mock('../ui/add-words-dialog', () => ({ AddWordsDialog: vi.fn(() => null) }))
vi.mock('@/features/auth', () => ({ useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'u' } } } }) }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => ({}) }))
vi.mock('./story-comments', () => ({ StoryComments: vi.fn() }))
vi.mock('./story-page-comments', () => ({ StoryPageComments: vi.fn(() => null) }))
vi.mock('@tanstack/react-router', async importOriginal => ({ ...await importOriginal<typeof import('@tanstack/react-router')>(), useParams: () => ({ storyId: 's', chapterId: 'c' }), useLocation: () => undefined }))
vi.mock('../hooks/use-open-at-top', () => ({ useOpenAtTop: vi.fn() }))
vi.mock('@/features/study', () => ({ useCardFontControls: () => font }))
vi.mock('@/shared/hooks/use-form-factor', () => ({ useFormFactor: () => layout }))
vi.mock('@/shared/hooks/use-mobile', () => ({ useIsMobile: () => layout === 'phone' }))
vi.mock('@/shared/hooks/use-frame-title', () => ({ useFrameTitle: vi.fn() }))
vi.mock('./story-page-model', () => ({ buildStoryPageModel: () => info }))
vi.mock('../hooks/use-story-detail', () => ({ useStoryDetail: () => detail }))
vi.mock('../hooks/use-story-facets', () => ({ useStoryFacets: () => facets }))
vi.mock('../hooks/use-reading-language', () => ({ useReadingLanguage: () => ({ reading: { id: 2, code: 'vi' } }) }))
vi.mock('../hooks/use-chapter-blocks', () => ({ useChapterBlocks: () => chapter }))
vi.mock('../hooks/use-story-library', () => ({ useStoryLibrary: () => ({ savePosition: vi.fn() }) }))
vi.mock('../hooks/use-library-toggle', () => ({ useLibraryToggle: () => ({ toggle }) }))
vi.mock('../hooks/use-translation-toggle', () => ({ useTranslationToggle: () => ({ shown: true }) }))
vi.mock('../hooks/use-chapter-like', () => ({ useChapterLike: () => ({}) }))
vi.mock('../hooks/use-comment-counts', () => ({ useCommentCounts: () => ({ counts: { chapter: 5 } }) }))
vi.mock('@/features/media', () => ({ usePublishedMediaUrls: () => ({}) }))
vi.mock('../hooks/use-saved-story-words', () => ({ useSavedStoryWords: () => saved }))
vi.mock('../hooks/use-add-story-words', () => ({ useAddStoryWords: () => add }))
vi.mock('../hooks/use-reading-anchor', () => ({ useReadingAnchor: () => ({ jumpTo }) }))
vi.mock('../hooks/use-resume-notice', () => ({ useResumeNotice: () => null }))
vi.mock('../hooks/use-saved-position', () => ({ useSavedPosition: () => ({ position: { chapterId: null, readChapterIds: [] } }) }))
vi.mock('../hooks/use-story-words', () => ({ useStoryWords: () => list }))
vi.mock('../hooks/use-save-shortcut', () => ({ useSaveShortcut: () => undefined }))

const reader = () => vi.mocked(ReaderView).mock.calls.at(-1)![0]
const page = () => vi.mocked(StoryPageView).mock.calls.at(-1)![0]
const dialog = () => vi.mocked(AddWordsDialog).mock.calls.at(-1)![0]

const info = { id: 's', title: 'Story', inLibrary: true, textLanguageId: 1, isLearnable: true }
const data = { story: info, chapters: [{ id: 'before' }, { id: 'c', title: 'Chapter' }, { id: 'after' }] }
let detail: { status: string; data: typeof data | null } = { status: 'ready', data }
const facets = { status: 'ready', data: { allLanguages: [{ id: 1, code: 'ko' }] } }
const block = { id: 'p', kind: 'text', text: '기차', marks: [], terms: [{ id: 't', start: 0, length: 2, meaning: 'tàu', lemma: null }] }
const chapter = { status: 'ready', blocks: [block], positions: null }
let layout = 'desktop'
const list = { status: 'ready', data: [{ key: 'a' }, { key: 'b' }] }
const saved = { canSave: true, isSaved: vi.fn(() => false), save: vi.fn(), deckName: 'Words' }
const add = { open: vi.fn(), submit: vi.fn(), close: vi.fn() }
const font = { ready: true, modifierOf: () => 0, setModifier: vi.fn() }
const toggle = vi.fn()
const jumpTo = vi.fn()
const lookup = () => (reader().panel.lookup as ReactElement<TermCardProps>).props
const words = () => (reader().panel.words as ReactElement<ReaderWordsProps>).props

it('distinguishes missing chapters, offline content, loading and retry', () => {
  const { rerender } = renderWithIntl(<StoryReaderScreen />)
  expect(reader()).toMatchObject({ status: 'ready', previous: { id: 'before' }, next: { id: 'after' }, chapterCommentCount: 5 })
  for (const status of ['error', 'offline', 'loading', 'ready']) {
    chapter.status = status
    rerender(<StoryReaderScreen />)
    expect(reader().status).toBe(status)
  }
  for (const status of ['error', 'loading', 'ready']) {
    detail = { status, data: null }
    facets.status = status
    font.ready = false
    rerender(<StoryReaderScreen />)
    expect(reader().status).toBe(status === 'ready' ? 'notFound' : status)
    expect(reader().font).toBeNull()
  }
  detail = { status: 'ready', data }
  font.ready = true
  act(() => reader().onRetry())
  expect(reader().storyTitle).toBe('Story')
  reader().onAddToLibrary()
  expect(toggle).toHaveBeenCalledWith('s', false)
  reader().font!.onSmaller()
  reader().font!.onLarger()
  expect(font.setModifier.mock.calls).toEqual([['ko', -1], ['ko', 1]])
})

it.each(['desktop', 'tablet', 'phone'])('looks up and saves a term, then navigates from the %s panel', async device => {
  layout = device
  vi.clearAllMocks()
  const { rerender } = renderWithIntl(<StoryReaderScreen />)
  expect(reader().blocks.renderTerm()).toBeNull()
  for (const shown of [true, false]) {
    act(() => reader().blocks.onToggleParagraph('p'))
    expect(reader().blocks.shownParagraphs.has('p')).toBe(shown)
  }
  act(() => reader().blocks.onOpenComments('p'))
  expect(reader().blocks.selectedId).toBe('p')
  act(() => reader().onOpenChapterComments())
  expect(reader().chapterComments).toBeTruthy()
  act(() => reader().blocks.onTermOpenChange('p', 't', true))
  expect(reader().blocks.renderTerm()).not.toBeNull()
  expect(lookup().saving?.shortcut).toBe(device !== 'phone')
  lookup().saving!.onSave()
  expect(saved.save).toHaveBeenCalledWith(expect.objectContaining({ front: '기차' }))
  act(() => reader().blocks.onTermOpenChange('p', 't', false))
  const term = words().items[0]!.term
  act(() => words().onPick(term))
  words().onSave(term)
  act(() => lookup().place!.onGo())
  if (device !== 'desktop') expect(jumpTo).not.toHaveBeenCalled()
  reader().panel.onSheetClosed()
  await waitFor(() => expect(jumpTo).toHaveBeenCalledWith('p'))
  act(() => words().onPick(term))
  saved.isSaved = vi.fn(() => true)
  rerender(<StoryReaderScreen />)
  expect(reader().blocks.savedTermIds!.has('t')).toBe(true)
  saved.isSaved = vi.fn(() => false)
  saved.canSave = false
  rerender(<StoryReaderScreen />)
  expect(lookup().saving).toBeNull()
  saved.canSave = true
  rerender(<StoryReaderScreen />)
  act(() => lookup().saving!.onChooseDeck())
  expect(add.open).toHaveBeenCalledWith([term.storyWord])
  add.submit.mockResolvedValue(true)
  await act(async () => dialog().onSubmit())
  expect(add.close).toHaveBeenCalled()
})

it('preserves picked words after a failed save and clears them on success', async () => {
  const { rerender } = renderWithIntl(<StoryScreen />)
  expect(page().words.status).toBe('ready')
  act(() => page().words.onPickAll())
  act(() => page().words.onToggle('b'))
  page().words.onAdd()
  expect(add.open).toHaveBeenLastCalledWith([{ key: 'a' }])
  add.submit.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  await act(async () => dialog().onSubmit())
  expect(page().words.picked.size).toBe(1)
  await act(async () => dialog().onSubmit())
  expect(page().words.picked.size).toBe(0)
  act(() => page().words.onToggle('a'))
  act(() => page().words.onPickNone())
  const first = page().words.shown
  act(() => page().words.onMore())
  expect(page().words.shown).toBeGreaterThan(first)
  page().onToggleLibrary()
  expect(toggle).toHaveBeenCalledWith('s', true)
  const original = list.data
  list.data = []
  for (const status of ['loading', 'ready']) {
    list.status = status
    rerender(<StoryScreen />)
    expect(page().words.status).toBe(status === 'ready' ? 'empty' : 'loading')
  }
  list.data = original
  for (const status of ['loading', 'error', 'ready']) {
    detail = { status, data: null }
    rerender(<StoryScreen />)
    expect(page().status).toBe(status === 'ready' ? 'notFound' : status)
    expect(page().words.status).toBe('notInLibrary')
  }
  detail = { status: 'ready', data }
  act(() => page().onRetry())
  expect(page().status).toBe('ready')
})
