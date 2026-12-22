import { fireEvent } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { TermCard } from './term-card'

it('shows context, navigation and save controls only for actionable terms', () => {
  const term = {
    id: 't', blockId: 'b', word: '말', written: '말', transcription: 'mal', partOfSpeech: 'noun',
    meaning: 'word', context: { before: '', after: '!' }, sentence: '말!',
    storyWord: { key: 'k', front: '말', meaning: 'word', transcription: null, sentence: '말!' },
  }
  const saving = { saved: false, shortcut: true, deckName: 'Story', onSave: vi.fn(), onChooseDeck: vi.fn() }
  const place = { number: 1, onGo: vi.fn() }
  const { container, rerender, queryByText, getAllByRole, queryAllByRole } = renderWithIntl(<TermCard term={term} lang="ko" saving={saving} place={place} />)
  assertScreenContracts(container)
  expect(queryByText('mal · noun')).toBeInTheDocument()
  expect(queryByText('S')).toBeInTheDocument()
  getAllByRole('button').forEach(button => fireEvent.click(button))
  for (const callback of [place.onGo, saving.onSave, saving.onChooseDeck]) expect(callback).toHaveBeenCalledOnce()
  rerender(<TermCard term={term} lang="ko" saving={{ ...saving, saved: true }} />)
  expect(queryByText('S')).toBeNull()
  expect(getAllByRole('button')).toHaveLength(2)
  rerender(<TermCard term={{ ...term, transcription: '', partOfSpeech: null, meaning: null, storyWord: null }} lang="" saving={saving} />)
  expect(queryByText('word')).toBeNull()
  expect(queryAllByRole('button')).toHaveLength(0)
  rerender(<TermCard term={term} lang="ko" saving={null} />)
  expect(queryAllByRole('button')).toHaveLength(0)
})
