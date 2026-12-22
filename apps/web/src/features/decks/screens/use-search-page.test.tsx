import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useSearchPage } from './use-search-page'
import { useCuratedLibraryPage } from './use-curated-library-page'
import { useCuratedPreviewPage } from './use-curated-preview-page'

let client: object | null = {}
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
const deck = { id: 'd', firstName: 'Travel', secondName: 'Du lịch', firstLanguageId: 1, secondLanguageId: 2, parentId: null, isHidden: false, cards: [] }
const data = { decks: [deck], languages: [{ id: 1, code: 'en' }], deckIdsWithCards: [] }
let list = { status: 'loading', data }
let rows = { status: 'loading', data: [] }
const preview = { state: { status: 'loading', value: null as null | typeof deck }, reload: vi.fn() }
const entry = { ...deck, tags: [{ name: 'Places' }], myCopies: 1 }
const library = { state: { status: 'loading', value: [entry] }, reload: vi.fn() }
const clone = vi.fn()
const speak = vi.fn()
const search = vi.fn()
let readCards: (db: object) => unknown

vi.mock('@/features/catalogue', () => ({
  useDeckList: () => list, CardRepository: class { search = search }, visibleBranchIds: () => ['d'],
  deckDisplayName: () => 'Travel', languagePairLabel: () => 'en-vi', folderDeckIds: () => new Set(),
}))
vi.mock('@/features/curated', () => ({ listLibrary: vi.fn(), cloneDeck: (...args: unknown[]) => clone(...args) }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => ({}) }))
vi.mock('@/shared/hooks/use-frame-title', () => ({ useFrameTitle: vi.fn() }))
vi.mock('@/shared/hooks/use-can-speak', () => ({ useCanSpeak: () => true }))
vi.mock('@/shared/lib/speech', () => ({ speak: (...args: unknown[]) => speak(...args) }))
vi.mock('@/shared/hooks/use-live-read', () => ({
  useLiveRead: (_db: unknown, read: typeof readCards) => { readCards = read; return rows },
}))
vi.mock('@/infrastructure/supabase/use-server-read', () => ({
  useServerRead: (_read: unknown, what: string) => what === 'the curated library' ? library : preview,
}))

it('trims deferred queries and changes from branch search to global search', () => {
  list = { status: 'loading', data }
  const onQueryChange = vi.fn()
  const { result, rerender } = renderHook((scope: 'all' | undefined) => useSearchPage({
    query: '', deckId: 'd', scope, onQueryChange, onScopeChange: vi.fn(),
  }))
  expect(result.current.results.status).toBe('idle')
  act(() => result.current.onQueryChange(' tra '))
  expect(onQueryChange).toHaveBeenCalledWith(' tra ')
  expect(result.current.results.status).toBe('loading')
  for (const status of ['error', 'ready']) {
    list = { status, data }
    rerender()
    expect(result.current.results.status).toBe(status === 'error' ? 'error' : 'loading')
  }
  rows = { ...rows, status: 'error' }
  rerender()
  expect(result.current.results.status).toBe('error')
  rows = { ...rows, status: 'ready' }
  rerender()
  expect(result.current.results).toMatchObject({ status: 'ready', decks: [{ id: 'd' }] })
  readCards({})
  expect(search).toHaveBeenCalledWith('tra', expect.objectContaining({ deckIds: ['d'] }))
  rerender('all')
  readCards({})
  expect(search).toHaveBeenLastCalledWith('tra', expect.objectContaining({ deckIds: undefined }))
})

it('clears an unavailable tag and asks before copying a deck twice', async () => {
  list = { status: 'ready', data }
  const { result, rerender } = renderHook(() => ({ page: useCuratedPreviewPage('d'), library: useCuratedLibraryPage() }))
  expect(result.current.page.status).toBe('loading')
  preview.state.status = 'ready'
  rerender()
  expect(result.current.page.status).toBe('not-found')
  preview.state.value = deck
  client = null
  rerender()
  act(result.current.page.onAdd)
  expect(result.current.page.copy.status).toBe('failed')
  client = {}
  clone.mockRejectedValueOnce(new Error()).mockResolvedValue('new')
  await act(async () => result.current.page.onAdd())
  expect(result.current.page.copy.status).toBe('failed')
  library.state.status = 'ready'
  rerender()
  act(() => result.current.library.onTagChange('Places'))
  expect(result.current.library.tag).toBe('Places')
  result.current.page.onSpeak?.('Travel')
  expect(speak).toHaveBeenCalledWith('Travel', 'en')
  act(result.current.page.onAdd)
  expect(result.current.page.confirmOpen).toBe(true)
  await act(async () => result.current.page.onConfirmAdd())
  expect(result.current.page.copy).toEqual({ status: 'done', deckId: 'new' })
  expect(library.reload).toHaveBeenCalledOnce()
  library.state.value = []
  rerender()
  expect(result.current.library.tag).toBeNull()
})
