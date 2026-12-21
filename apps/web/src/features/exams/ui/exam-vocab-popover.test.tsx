import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { ExamVocabPopover } from './exam-vocab-popover'

describe('ExamVocabPopover (WBS-EXM-P2-02)', () => {
  it('auto-fills meaning from exam vocabulary lookup and saves to SRS with confirmation badge', async () => {
    const onSave = vi.fn().mockResolvedValue({ status: 'created', deckId: 'd1' })
    const lookup = vi.fn((word: string) =>
      word.includes('도서관') ? { term: '도서관', meaning: 'thư viện', found: true } : { term: word, meaning: '', found: false },
    )

    renderWithIntl(
      <ExamVocabPopover
        open
        initialTerm="도서관"
        contextSentence="도서관에서 책을 읽습니다."
        decks={[{ id: 'd1', name: 'TOPIK I' }]}
        saving={false}
        lookup={lookup}
        onSave={onSave}
      />,
    )

    expect(screen.getByDisplayValue('도서관')).toBeInTheDocument()
    expect(screen.getByDisplayValue('thư viện')).toBeInTheDocument()
    expect(screen.getByText('Đã tự điền nghĩa từ danh sách từ vựng của đề')).toBeInTheDocument()
    expect(screen.getByText('도서관에서 책을 읽습니다.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '+ Lưu vào SRS' }))

    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ term: '도서관', meaning: 'thư viện', contextSentence: '도서관에서 책을 읽습니다.', deckId: null }))
    expect(await screen.findByText('Đã lưu vào bộ ôn tập')).toBeInTheDocument()
  })

  it('shows already_exists badge when term is already in deck', async () => {
    const onSave = vi.fn().mockResolvedValue({ status: 'already_exists', deckId: 'd1' })

    renderWithIntl(
      <ExamVocabPopover
        open
        initialTerm="학교"
        decks={[]}
        saving={false}
        lookup={(word) => ({ term: word, meaning: '', found: false })}
        onSave={onSave}
      />,
    )

    fireEvent.change(screen.getByPlaceholderText('Nhập nghĩa để ôn tập…'), { target: { value: 'trường học' } })
    fireEvent.click(screen.getByRole('button', { name: '+ Lưu vào SRS' }))

    expect(await screen.findByText('Từ này đã có trong bộ thẻ')).toBeInTheDocument()
  })
})
