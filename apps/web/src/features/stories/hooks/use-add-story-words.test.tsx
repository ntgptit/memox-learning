import { useAddStoryWords } from './use-add-story-words'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const toast = vi.fn()
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => ({ add: toast }) }))
vi.mock('@/shared/hooks/use-t', () => ({ useT: () => (key: string) => key }))
const run = async (action: () => unknown) => act(async () => { await action() })

const read = vi.fn()
const save = vi.fn()
const db = {}
let signedIn = false
vi.mock('@/features/auth', () => ({ useAuth: () => ({ state: { status: signedIn ? 'signedIn' : 'signedOut', session: { user: { id: 'u' } } } }) }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => db }))
vi.mock('../data/story-word-cards', () => ({ readWordDecks: () => read(), addStoryWords: (...args: unknown[]) => save(...args) }))
const source = { title: 'Story', pair: { firstLanguageId: 1, secondLanguageId: 2 } }
const words = [{ key: 'a', front: '말', meaning: 'word', transcription: null, sentence: '' }]

beforeEach(() => {
  vi.clearAllMocks()
  signedIn = false
  read.mockReset()
  save.mockReset()
})

it('waits for a signed-in owner, reads decks and reports additions and duplicates separately', async () => {
  read.mockResolvedValue([{ id: 'd', name: 'Words' }])
  const { result, rerender } = renderHook((available: boolean) => useAddStoryWords(available ? source : null), { initialProps: false })
  expect(await result.current.submit()).toBe(false)
  act(() => result.current.open(words))
  expect(await result.current.submit()).toBe(false)
  rerender(true)
  await waitFor(() => expect(result.current.decks).toHaveLength(1))
  expect(await result.current.submit()).toBe(false)
  signedIn = true
  act(() => result.current.setDeckId('d'))
  save.mockResolvedValueOnce({ deckId: 'd', added: 1, duplicates: ['말'] }).mockResolvedValueOnce({ deckId: 'new', added: 0, duplicates: [] })
  await run(result.current.submit)
  expect(save).toHaveBeenCalledWith(db, expect.objectContaining({ ownerId: 'u', deckId: 'd', words }))
  expect(toast.mock.calls.map(([notice]) => notice.type)).toEqual(['success', 'info'])
  act(result.current.close)
  await run(() => result.current.open(words))
  expect(result.current.deckId).toBe('d')
  act(() => result.current.setDeckId(''))
  await run(result.current.submit)
  expect(save).toHaveBeenLastCalledWith(db, expect.objectContaining({ deckId: null }))
  expect(toast).toHaveBeenCalledTimes(2)
})

it('falls back to the default deck and retains the selection when saving fails', async () => {
  signedIn = true
  read.mockRejectedValue(new Error('read'))
  save.mockRejectedValue('write failed')
  const { result } = renderHook(() => useAddStoryWords(source))
  await run(() => result.current.open(words))
  expect(result.current.decks).toEqual([])
  await run(result.current.submit)
  expect(result.current).toMatchObject({ words, busy: false })
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'error' }))
})
