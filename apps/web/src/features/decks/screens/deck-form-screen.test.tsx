import { act, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../../tests/render'

import { DeckFormScreen } from './deck-form-screen'
import { DeckFormView } from '../ui/deck-form-view'
import { DeckFormDialogs } from '../ui/deck-form-dialogs'
import { DeckDetailStatus } from '../ui/deck-detail-view'

vi.mock('../ui/deck-form-view', () => ({ DeckFormView: vi.fn(() => null) }))
vi.mock('../ui/deck-form-dialogs', () => ({ DeckFormDialogs: vi.fn(() => null) }))
vi.mock('../ui/deck-detail-view', () => ({ DeckDetailStatus: vi.fn(() => null) }))
vi.mock('@/features/auth', () => ({ useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'u' } } } }) }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => ({}) }))
const { HasCards, Locked } = vi.hoisted(() => ({ HasCards: class extends Error {}, Locked: class extends Error {} }))
vi.mock('@/features/catalogue', () => ({ useDeckList: () => list, DeckRepository: class { create = create; update = update },
  deckDisplayName: (deck: typeof parent) => deck.firstName,
  folderDeckIds: (decks: readonly { parentId: string | null }[], withCards: ReadonlySet<string> = new Set()) =>
    new Set(decks.map((item) => item.parentId).filter((id): id is string => id !== null && !withCards.has(id))),
  selectableParentIds: () => ['p', 'busy'], DeckHasCardsError: HasCards, DeckLanguagesLockedError: Locked }))
vi.mock('@/features/languages', () => ({ activeChoices: vi.fn(), languageOptions: () => [{ id: '1' }] }))
vi.mock('@/shared/hooks/use-leave-guard', () => ({ useLeaveGuard: (shouldBlock: () => boolean) => ({ blocked: shouldBlock() }) }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => ({ add: toast }) }))
vi.mock('../hooks/use-deck-cover-terms', () => ({ useDeckCoverTerms: () => new Map() }))

const view = () => vi.mocked(DeckFormView).mock.calls.at(-1)![0]
const dialogs = () => vi.mocked(DeckFormDialogs).mock.calls.at(-1)![0]
const status = () => vi.mocked(DeckDetailStatus).mock.calls.at(-1)![0]

const toast = vi.fn()
const create = vi.fn()
const update = vi.fn()
const saved = vi.fn()
const parent = { id: 'p', firstName: 'Parent', firstLanguageId: 1, secondLanguageId: 2, parentId: null, summary: { cardCount: 0 } }
const deck = { ...parent, id: 'd', parentId: 'p', summary: { cardCount: 4 } }
const data = { decks: [parent, deck, { ...parent, id: 'busy' }], languages: [{ id: 1, code: 'ko' }], pairs: [parent], deckIdsWithCards: ['busy', 'd'] }
const list = { status: 'ready', data }
const edit = (id: string) => <DeckFormScreen mode="edit" deckId={id} onSaved={saved} />
const add = (parentId: string | null) => <DeckFormScreen key={parentId} mode="create" parentId={parentId} onSaved={saved} />

it('distinguishes loading, unavailable and missing decks', () => {
  list.status = 'loading'
  const { rerender } = renderWithIntl(edit('gone'))
  expect(status().status).toBe('loading')
  list.status = 'error'
  rerender(edit('gone'))
  expect(status().status).toBe('error')
  list.status = 'ready'
  rerender(edit('gone'))
  expect(status().status).toBe('missing')
})

it('inherits parent languages and excludes occupied parents from the choices', async () => {
  list.data = { ...data, languages: [], pairs: [] }
  const { rerender } = renderWithIntl(add(null))
  expect(view().notice).toBe('deck.create.noLanguages')
  list.data = data
  rerender(add('busy'))
  expect(view().notice).toBe('deck.create.hasCards')
  rerender(add('p'))
  expect(view().parents).toEqual([{ id: 'p', label: 'Parent' }])
  const values = { ...view().form.getValues(), firstName: 'New' }
  expect(values).toMatchObject({ parentId: 'p', firstLanguageId: '1', secondLanguageId: '2' })
  create.mockResolvedValue({ id: 'new' })
  await act(async () => { view().onSubmit(values) })
  await waitFor(() => expect(saved).toHaveBeenCalledWith('new'))
  expect(create).toHaveBeenCalledWith('u', expect.objectContaining({ firstLanguageId: 1, parentId: 'p' }))
})

it('asks before changing either language on a populated deck and lets the user cancel', async () => {
  list.data = { ...data, deckIdsWithCards: ['p', 'd', 'busy'] }
  const { rerender } = renderWithIntl(edit('d'))
  expect(view().parents).toHaveLength(1)
  const values = view().form.getValues()
  act(() => view().onSubmit({ ...values, firstLanguageId: '3' }))
  expect(dialogs().languageChange).toBe(true)
  act(dialogs().onLanguageChangeCancel)
  expect(update).not.toHaveBeenCalled()
  act(() => view().onSubmit({ ...values, secondLanguageId: '3' }))
  update.mockResolvedValue(undefined)
  await act(async () => { dialogs().onLanguageChangeConfirm() })
  expect(update).toHaveBeenCalledWith('d', expect.objectContaining({ secondLanguageId: 3 }))
  expect(saved).toHaveBeenCalledWith('d')
  rerender(<DeckFormScreen key="parent" mode="edit" deckId="p" onSaved={saved} />)
  expect(view().languagesLocked).toBe(true)
  list.data = data
})

it('keeps the editor available after repository errors', async () => {
  renderWithIntl(edit('d'))
  const messages = new Set()
  for (const error of [new HasCards(), new Locked(), new Error()]) {
    update.mockRejectedValueOnce(error)
    await act(async () => { view().onSubmit(view().form.getValues()) })
    expect(view().submitting).toBe(false)
    expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'error' }))
    messages.add(toast.mock.calls.at(-1)![0].title)
  }
  expect(messages.size).toBe(3)
})
