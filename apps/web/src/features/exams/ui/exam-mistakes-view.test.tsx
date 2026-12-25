import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { summarizeMistakeVault, type MistakeVaultEntry } from '../domain/mistake-srs'

import { ExamMistakesView } from './exam-mistakes-view'

const NOW = Date.parse('2026-12-16T10:00:00.000Z')

const dueEntry: MistakeVaultEntry = {
  id: 'm1',
  examId: 'e1',
  versionId: 'v1',
  questionRef: 'Q14',
  skill: 'reading',
  box: 1,
  wrongCount: 2,
  streak: 0,
  nextReviewAt: '2026-12-15T10:00:00.000Z',
  lastWrongAt: '2026-12-14T10:00:00.000Z',
  lastReviewedAt: null,
  masteredAt: null,
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
}

const masteredEntry: MistakeVaultEntry = {
  ...dueEntry,
  id: 'm2',
  questionRef: 'Q03',
  skill: 'listening',
  box: 4,
  wrongCount: 1,
  streak: 3,
  nextReviewAt: '2026-12-30T10:00:00.000Z',
  masteredAt: '2026-12-16T08:00:00.000Z',
}

describe('ExamMistakesView (SCR-C-EXAM-MISTAKES, WBS-EXM-P2-04)', () => {
  it('renders summary, skill breakdown, SRS box badges, quick review, and confirmed removal', async () => {
    const entries = [dueEntry, masteredEntry]
    const onReview = vi.fn().mockResolvedValue({ ...dueEntry, box: 2, streak: 1 })
    const onRemove = vi.fn().mockResolvedValue(undefined)

    const { container } = await renderWithRouter(
      <ExamMistakesView
        status="ready"
        online
        onRetry={vi.fn()}
        entries={entries}
        summary={summarizeMistakeVault(entries, NOW)}
        onReview={onReview}
        onRemove={onRemove}
        nowMs={NOW}
      />,
    )

    expect(await screen.findByText('1 câu đến hạn ôn hôm nay · Đã làm chủ 1/2 câu lỗi')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ôn ngay 1 câu đến hạn' })).toHaveAttribute('href', '/exams/sprint')
    expect(screen.getByText('Hộp 1')).toBeInTheDocument()
    expect(screen.getByText('Hộp 4')).toBeInTheDocument()
    expect(container.querySelector('#exam-mistakes-skills')).toHaveClass('sr-only', 'type-heading')
    expect(container.firstElementChild).toHaveClass('bg-background')
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    expect(container.querySelector('.bg-stage-rail')).toBeNull()
    expect(screen.getByRole('progressbar', { name: 'Tiến độ làm chủ sổ lỗi' })).toHaveAttribute('aria-valuenow', '50')
    assertScreenContracts(container)

    fireEvent.click(screen.getByRole('button', { name: 'Đã hiểu' }))
    await waitFor(() => expect(onReview).toHaveBeenCalledWith('m1', true))

    const removeButtons = screen.getAllByRole('button', { name: 'Gỡ khỏi sổ' })
    fireEvent.click(removeButtons[0]!)
    expect(await screen.findByText('Gỡ câu này khỏi Sổ câu sai?')).toBeInTheDocument()
    const confirmButtons = screen.getAllByRole('button', { name: 'Gỡ khỏi sổ' })
    fireEvent.click(confirmButtons[confirmButtons.length - 1]!)
    await waitFor(() => expect(onRemove).toHaveBeenCalledWith('m1'))
  })

  it('names each question by its exam and the number printed on the paper, not by its internal id', async () => {
    await renderWithRouter(
      <ExamMistakesView
        status="ready"
        online
        onRetry={vi.fn()}
        entries={[dueEntry]}
        summary={summarizeMistakeVault([dueEntry], NOW)}
        questionLabels={{ 'v1:Q14': { examTitle: 'TOPIK I 제102회', number: 44 } }}
        onReview={vi.fn()}
        onRemove={vi.fn()}
        nowMs={NOW}
      />,
    )
    expect(await screen.findByText('Câu 44')).toBeInTheDocument()
    expect(screen.getByText('TOPIK I 제102회')).toBeInTheDocument()
    expect(screen.queryByText('Q14')).toBeNull()
  })

  it('shows encouraging empty state when the vault has zero entries', async () => {
    const emptyView = await renderWithRouter(
      <ExamMistakesView
        status="ready"
        online
        onRetry={vi.fn()}
        entries={[]}
        summary={summarizeMistakeVault([], NOW)}
        onReview={vi.fn()}
        onRemove={vi.fn()}
        nowMs={NOW}
      />,
    )

    expect(await screen.findByText('Sổ câu sai đang trống')).toBeInTheDocument()
    expect(emptyView.container.firstElementChild).toHaveClass('bg-background')
    expect(emptyView.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(emptyView.container)
    emptyView.unmount()

    const loadingView = await renderWithRouter(
      <ExamMistakesView
        status="loading"
        online
        onRetry={vi.fn()}
        entries={[]}
        summary={summarizeMistakeVault([], NOW)}
        onReview={vi.fn()}
        onRemove={vi.fn()}
        nowMs={NOW}
      />,
    )
    assertScreenContracts(loadingView.container)
    loadingView.unmount()

    const errorView = await renderWithRouter(
      <ExamMistakesView
        status="error"
        online={false}
        onRetry={vi.fn()}
        entries={[]}
        summary={summarizeMistakeVault([], NOW)}
        onReview={vi.fn()}
        onRemove={vi.fn()}
        nowMs={NOW}
      />,
    )
    expect(await screen.findByText('Không tải được Sổ câu sai')).toBeInTheDocument()
    assertScreenContracts(errorView.container)
  })
})
