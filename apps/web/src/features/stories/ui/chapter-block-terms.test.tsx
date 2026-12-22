import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { EditorTerm } from '../domain/story-glossary'

import { BlockTerms } from './chapter-block-terms'

const TEXT = '기차표를 샀다'
const term = (id: string, start: number, length: number): EditorTerm => ({ id, start, length, meanings: { '2': 'vé tàu' }, transcription: '', partOfSpeechId: null, lemma: '', note: '', needsReview: false })
const TERMS = [term('t1', 0, 3), term('t2', 5, 2)]

function renderTerms(onRemove: (termId: string) => void) {
  return renderWithIntl(<BlockTerms text={TEXT} terms={TERMS} number={1} languageId={2} onAdd={vi.fn()} onEdit={vi.fn()} onConfirm={vi.fn()} onRemove={onRemove} />)
}

describe('BlockTerms (SCR-A-STORY-CHAPTER-REMOVE-TERM)', () => {
  it('asks again before unmarking a word; cancel keeps it (ST-A-STORY-CHAPTER-REMOVE-TERM-OPEN)', async () => {
    const onRemove = vi.fn()
    const { container } = renderTerms(onRemove)
    assertScreenContracts(container)
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ đánh dấu 기차표' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Bỏ đánh dấu 기차표?' })
    assertScreenContracts(dialog)
    expect(dialog).toHaveTextContent('Nghĩa, phiên âm và ghi chú của từ này bị xoá khi bạn lưu chương.')
    expect(onRemove).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Huỷ' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(onRemove).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Bỏ đánh dấu 기차표' })).toBeInTheDocument()
  })

  it('unmarks the word it was asked about once confirmed (ACT-A-STORY-CHAPTER-REMOVE-TERM-CONFIRM)', async () => {
    const onRemove = vi.fn()
    renderTerms(onRemove)
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ đánh dấu 샀다' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Bỏ đánh dấu 샀다?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Bỏ đánh dấu' }))
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledWith('t2')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })
})
