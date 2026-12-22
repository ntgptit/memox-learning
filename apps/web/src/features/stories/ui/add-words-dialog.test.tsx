import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { AddWordsDialog } from './add-words-dialog'

describe('AddWordsDialog (SCR-C-STORY-ADD-WORDS)', () => {
  it('picks a deck and adds story words', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    renderWithIntl(
      <AddWordsDialog
        words={[{ key: 'k1', front: '기차표', meaning: 'vé tàu', transcription: null, sentence: '' }]}
        decks={[{ id: 'd1', name: 'Món ăn' }]}
        deckId=""
        defaultDeckName="Truyện tiếng Hàn"
        busy={false}
        onDeckChange={vi.fn()}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    )
    const dialog = await screen.findByRole('dialog')
    assertScreenContracts(dialog)
    await user.click(within(dialog).getByRole('button', { name: 'Thêm' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})
