import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { IntlProvider } from 'react-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import type { StoryWord } from '../domain/story-words'

import { useSavedStoryWords } from './use-saved-story-words'

const database = { name: 'local' }
const liveRead = vi.fn()
const addStoryWords = vi.fn()
const toast = { add: vi.fn(), close: vi.fn() }

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => database }))
vi.mock('@/shared/hooks/use-live-read', () => ({ useLiveRead: (...args: unknown[]) => liveRead(...args) }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('@/features/auth', () => ({ useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'u1' } } } }) }))
vi.mock('../data/story-word-cards', () => ({
  SAVED_WORD_TABLES: ['decks', 'cards', 'card_sides'],
  readSavedWordKeys: vi.fn(),
  addStoryWords: (...args: unknown[]) => addStoryWords(...args),
}))

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <IntlProvider locale="vi" messages={MESSAGES.vi}>
      {children}
    </IntlProvider>
  )
}

const word = (front: string): StoryWord => ({ key: front, front, meaning: 'nghĩa', transcription: null, sentence: 'câu' })
const SOURCE = { title: 'Tale', pair: { firstLanguageId: 1, secondLanguageId: 2 } }

function waiting(): { promise: Promise<void>; finish: () => void } {
  let finish = () => {}
  const promise = new Promise<void>((resolve) => {
    finish = resolve
  })
  return { promise, finish }
}

describe('useSavedStoryWords (29.7, ST12)', () => {
  beforeEach(() => {
    liveRead.mockReset().mockReturnValue({ status: 'ready', data: new Set(['old']) })
    addStoryWords.mockReset()
    toast.add.mockReset()
  })

  it('knows the words already in the story deck and marks a new one saved at the first tap', async () => {
    const save = waiting()
    addStoryWords.mockReturnValue(save.promise)
    const { result } = renderHook(() => useSavedStoryWords(SOURCE), { wrapper: Wrapper })
    expect(result.current.isSaved('old')).toBe(true)
    await act(async () => result.current.save(word('sun')))
    expect(result.current.isSaved('sun')).toBe(true)
    expect(result.current.announcement).toBe('Đã lưu “sun” vào Từ truyện: Tale')
    expect(addStoryWords).toHaveBeenCalledWith(database, { ownerId: 'u1', words: [word('sun')], pair: SOURCE.pair, deckId: null, defaultDeckName: 'Từ truyện: Tale' })
    await act(async () => save.finish())
  })

  it('saves one word at a time, so two quick taps make one story deck, and never twice the same word', async () => {
    const first = waiting()
    addStoryWords.mockReturnValueOnce(first.promise).mockResolvedValue(undefined)
    const { result } = renderHook(() => useSavedStoryWords(SOURCE), { wrapper: Wrapper })
    await act(async () => {
      result.current.save(word('sun'))
      result.current.save(word('moon'))
    })
    expect(addStoryWords).toHaveBeenCalledTimes(1)
    await act(async () => first.finish())
    expect(addStoryWords).toHaveBeenCalledTimes(2)
    await act(async () => result.current.save(word('sun')))
    expect(addStoryWords).toHaveBeenCalledTimes(2)
  })

  it('takes the mark back and says so when the save fails', async () => {
    addStoryWords.mockRejectedValue(new Error('disk full'))
    const { result } = renderHook(() => useSavedStoryWords(SOURCE), { wrapper: Wrapper })
    await act(async () => result.current.save(word('sun')))
    expect(result.current.isSaved('sun')).toBe(false)
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chưa thêm được từ vào bộ thẻ. Thử lại.', type: 'error' }))
  })

  it('drops pending keys once stored includes them so a later deletion in another tab clears the saved mark', async () => {
    addStoryWords.mockResolvedValue(undefined)
    let current = new Set(['old'])
    liveRead.mockImplementation(() => ({ status: 'ready', data: current }))
    const { result, rerender } = renderHook(() => useSavedStoryWords(SOURCE), { wrapper: Wrapper })
    await act(async () => result.current.save(word('sun')))
    expect(result.current.isSaved('sun')).toBe(true)
    current = new Set(['old', 'sun'])
    rerender()
    expect(result.current.isSaved('sun')).toBe(true)
    current = new Set(['old'])
    rerender()
    expect(result.current.isSaved('sun')).toBe(false)
  })

  it('clears pending marks when the story deck or language pair changes', async () => {
    addStoryWords.mockReturnValue(waiting().promise)
    const { result, rerender } = renderHook(({ source }) => useSavedStoryWords(source), {
      wrapper: Wrapper,
      initialProps: { source: SOURCE },
    })
    await act(async () => result.current.save(word('sun')))
    expect(result.current.isSaved('sun')).toBe(true)
    rerender({ source: { title: 'Other', pair: SOURCE.pair } })
    expect(result.current.isSaved('sun')).toBe(false)
  })

  it('does not read or save without a word pair (STY-80)', () => {
    const { result } = renderHook(() => useSavedStoryWords({ title: 'Tale', pair: null }), { wrapper: Wrapper })
    expect(result.current.canSave).toBe(false)
    expect(liveRead.mock.calls.at(-1)?.[0]).toBeNull()
  })
})
