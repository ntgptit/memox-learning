import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { CardEditorScreen } from './card-editor-screen'

const fake = vi.hoisted(() => ({
  preferences: { status: 'ready', data: { 'card.duplicates.check': true, 'card.duplicates.all_decks': false } } as { status: string; data?: Record<string, unknown> },
  findDuplicates: vi.fn(async () => [] as { side: 'first' | 'second' }[]),
  editor: {} as Record<string, unknown>,
}))
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  Link: ({ children }: { children?: ReactNode }) => <a href="/">{children}</a>,
}))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => ({}) }))
vi.mock('@/shared/hooks/use-leave-guard', () => ({ useLeaveGuard: () => ({ open: false, stay: () => undefined, leave: () => undefined }) }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'learner-1' } } } }),
}))
vi.mock('@/features/preferences', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/preferences')>()),
  usePreferenceValues: () => fake.preferences,
}))
vi.mock('@/features/catalogue', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/features/catalogue')>()
  class CardRepository {
    findDuplicates(...args: unknown[]) {
      return (fake.findDuplicates as (...values: unknown[]) => Promise<unknown>)(...args)
    }
  }
  return { ...original, CardRepository }
})
vi.mock('@/shared/hooks/use-live-read', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/hooks/use-live-read')>()),
  useLiveRead: () => ({
    status: 'ready',
    data: {
      deck: { id: 'deck-1', firstName: 'Tiếng Đức', secondName: '', parentId: null },
      card: null,
      firstLanguage: { name: 'German', code: 'de' },
      secondLanguage: { name: 'Vietnamese', code: 'vi' },
      firstGenders: [],
      secondGenders: [],
      partsOfSpeech: [],
      moveTargets: [],
      deckIdsWithSubDecks: new Set(),
      deckNames: new Map(),
      ...fake.editor,
    },
  }),
}))

async function typeWord() {
  renderWithIntl(<CardEditorScreen deckId="deck-1" cardId={null} onOpenDeck={() => undefined} />)
  await userEvent.setup().type(screen.getByRole('textbox', { name: /Tiếng Đức/ }), 'Hund')
}

beforeEach(() => {
  fake.editor = {}
})

const side = (text: string, genderIds: number[]) => ({ id: `side-${text}`, text, transcription: null, example: null, note: null, genderIds })

describe('CardEditorScreen catalogue labels and stopped rows (P3a)', () => {
  beforeEach(() => {
    fake.editor = {
      card: { id: 'card-1', deckId: 'deck-1', partOfSpeechId: 2, first: side('Hund', [2]), second: side('chó', []) },
      firstGenders: [
        { id: 1, code: 'masculine', abbreviation: 'm', label_vi: 'Giống đực (DB)', label_en: '', is_active: 1 },
        { id: 2, code: 'feminine', abbreviation: 'f', label_vi: '', label_en: '', is_active: 0 },
        { id: 3, code: 'neuter', abbreviation: 'n', label_vi: 'Giống trung', label_en: '', is_active: 0 },
      ],
      partsOfSpeech: [
        { id: 1, code: 'verb', abbreviation: 'v.', label_vi: 'Động từ', label_en: 'Verb', is_active: 1 },
        { id: 2, code: 'noun', abbreviation: 'n.', label_vi: 'Danh từ (DB)', label_en: 'Noun', is_active: 0 },
      ],
    }
  })

  it('names the genders from the catalogue, keeps the stopped one the card carries and hides the other', () => {
    renderWithIntl(<CardEditorScreen deckId="deck-1" cardId="card-1" onOpenDeck={() => undefined} />)
    expect(screen.getByRole('button', { name: 'Giống đực (DB)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Giống cái' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Giống trung' })).not.toBeInTheDocument()
  })

  it('keeps the stopped part of speech of the card, named from the catalogue', () => {
    renderWithIntl(<CardEditorScreen deckId="deck-1" cardId="card-1" onOpenDeck={() => undefined} />)
    expect(screen.getByRole('combobox')).toHaveTextContent('Danh từ (DB)')
  })
})

describe('CardEditorScreen side names', () => {
  it('names each side in the interface language, not by the catalogue name (defect 2026-12-10-deck-form-language-names-from-database-again)', () => {
    renderWithIntl(<CardEditorScreen deckId="deck-1" cardId={null} onOpenDeck={() => undefined} />)
    expect(screen.getByRole('textbox', { name: /Tiếng Đức/ })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Tiếng Việt/ })).toBeInTheDocument()
    expect(screen.queryByText(/German/)).not.toBeInTheDocument()
  })
})

describe('CardEditorScreen duplicate check (ACT-C-SETTINGS-CARDS-DUPES)', () => {
  beforeEach(() => {
    fake.findDuplicates.mockClear()
    fake.preferences = { status: 'ready', data: { 'card.duplicates.check': true, 'card.duplicates.all_decks': false } }
  })

  it('checks this deck only by default', async () => {
    await typeWord()
    await waitFor(() => expect(fake.findDuplicates).toHaveBeenCalled())
    expect(fake.findDuplicates).toHaveBeenLastCalledWith(expect.objectContaining({ deckId: 'deck-1' }), undefined, { allDecks: false })
  })

  it('checks every deck when Settings → Cards says so', async () => {
    fake.preferences = { status: 'ready', data: { 'card.duplicates.check': true, 'card.duplicates.all_decks': true } }
    await typeWord()
    await waitFor(() => expect(fake.findDuplicates).toHaveBeenCalled())
    expect(fake.findDuplicates).toHaveBeenLastCalledWith(expect.anything(), undefined, { allDecks: true })
  })

  it('does not check at all when the check is off', async () => {
    fake.preferences = { status: 'ready', data: { 'card.duplicates.check': false, 'card.duplicates.all_decks': true } }
    await typeWord()
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(fake.findDuplicates).not.toHaveBeenCalled()
  })
})
