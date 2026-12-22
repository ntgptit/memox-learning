import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { EditorTerm } from '../domain/story-glossary'
import { useGlossaryTermForm } from '../hooks/use-glossary-term-form'
import { BlockTerms as BlockTermsEditor } from './chapter-block-terms'
import { GlossaryTermDialog } from './glossary-term-dialog'

const term: EditorTerm = { id: 't1', start: 4, length: 3, meanings: { 2: 'mặt trời' }, transcription: '', partOfSpeechId: null, lemma: '', note: '', needsReview: true }

describe('BlockTermsEditor', () => {
  it('lists each word with its meaning and offers to confirm one an edit touched', async () => {
    const props = { onAdd: vi.fn(), onEdit: vi.fn(), onConfirm: vi.fn(), onRemove: vi.fn() }
    renderWithIntl(<BlockTermsEditor text="The sun rose." terms={[term]} number={2} languageId={2} {...props} />)
    const list = screen.getByRole('list', { name: 'Từ đánh dấu của khối 2' })
    expect(list).toHaveTextContent('sun · mặt trời')
    expect(list).toHaveTextContent('Cần kiểm lại')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Xác nhận từ sun' }))
    expect(props.onConfirm).toHaveBeenCalledWith('t1')
    await user.click(screen.getByRole('button', { name: 'Bỏ đánh dấu sun' }))
    expect(props.onRemove).not.toHaveBeenCalled()
    await user.click(within(await screen.findByRole('alertdialog', { name: 'Bỏ đánh dấu sun?' })).getByRole('button', { name: 'Bỏ đánh dấu' }))
    expect(props.onRemove).toHaveBeenCalledWith('t1')
    await user.click(screen.getByRole('button', { name: 'Đánh dấu từ' }))
    expect(props.onAdd).toHaveBeenCalledOnce()
  })
})

describe('GlossaryTermDialog', () => {
  it('says when the word is not in the paragraph and saves a found one with its meaning', async () => {
    const onSubmit = vi.fn()
    const onClose = vi.fn()
    function Harness() {
      const form = useGlossaryTermForm({ languages: [{ id: 2, code: 'vi', name: 'Tiếng Việt' }], text: 'The sun rose.', terms: [], editing: null, onSubmit })
      return <GlossaryTermDialog form={form} partsOfSpeech={[{ id: 3, label: 'n.' }]} lookup={{ status: 'idle' }} onLookup={vi.fn()} onClose={onClose} />
    }
    renderWithIntl(<Harness />)
    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox', { name: /Từ trong đoạn/ }), 'moon')
    expect(screen.getByRole('textbox', { name: /Từ trong đoạn/ })).toHaveAccessibleDescription(/Không thấy từ này trong đoạn./)
    await user.clear(screen.getByRole('textbox', { name: /Từ trong đoạn/ }))
    await user.type(screen.getByRole('textbox', { name: /Từ trong đoạn/ }), 'rose')
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: /Nghĩa/ }), 'mọc')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ start: 8, length: 4, meanings: { 2: 'mọc' } }))
  })

  it('looks the word up in the linked decks and takes a card meaning (STY-60)', async () => {
    const onLookup = vi.fn()
    const onSubmit = vi.fn()
    const card = { id: 'c1', front: 'sun', meaning: 'mặt trời', transcription: 'sʌn', partOfSpeechId: 3, deckName: 'Nature', languageId: 2 }
    function Harness() {
      const form = useGlossaryTermForm({ languages: [{ id: 2, code: 'vi', name: 'Tiếng Việt' }], text: 'The sun rose.', terms: [], editing: null, onSubmit })
      return <GlossaryTermDialog form={form} partsOfSpeech={[{ id: 3, label: 'n.' }]} lookup={{ status: 'ready', word: 'sun', cards: [card] }} onLookup={onLookup} onClose={vi.fn()} />
    }
    renderWithIntl(<Harness />)
    assertScreenContracts(document.body)
    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox', { name: /Từ trong đoạn/ }), 'sun')
    await user.click(screen.getByRole('button', { name: 'Tìm trong bộ thẻ gắn kèm' }))
    expect(onLookup).toHaveBeenCalledWith('sun')
    expect(screen.getByRole('list', { name: 'Thẻ khớp trong bộ gắn kèm' })).toHaveTextContent('sun · mặt trời (Nature)')
    await user.click(screen.getByRole('button', { name: 'Dùng thẻ sun' }))
    expect(screen.getByRole('textbox', { name: /Nghĩa/ })).toHaveValue('mặt trời')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ meanings: { 2: 'mặt trời' }, transcription: 'sʌn', partOfSpeechId: 3, lemma: '' }))
  })
})
