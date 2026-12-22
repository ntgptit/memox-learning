import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamFormat, PublishedExam } from '../data/exam-catalogue'

import { ExamListView, type ExamListViewProps } from './exam-list-view'

const format: ExamFormat = { id: 'f1', code: 'topik-ii', name: 'TOPIK II', skills: ['listening', 'reading'], levelMin: 3, levelMax: 6, examCount: 2 }
const exam: PublishedExam = {
  examId: 'e1',
  versionId: 'v1',
  code: '96',
  title: 'TOPIK II kỳ 96',
  kind: 'test',
  sections: [{ skill: 'reading', questionCount: 50, durationSeconds: 4200, maxScore: 100 }],
  features: { explanations: true, transcripts: true, vocabularyDeckId: null },
  questionCount: 50,
  myAttempts: 0,
  myBest: null,
  myOpenAttempts: 1,
}

function props(overrides: Partial<ExamListViewProps> = {}): ExamListViewProps {
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    format,
    exams: [exam],
    kindCounts: { test: 1, practice: 3 },
    kind: 'test',
    onKindChange: vi.fn(),
    skillOptions: [
      { skill: null, count: 1 },
      { skill: 'listening', count: 0 },
      { skill: 'reading', count: 1 },
    ],
    skill: null,
    onSkillChange: vi.fn(),
    ...overrides,
  }
}

describe('ExamListView (S24, SCR-C-EXAM-LIST)', () => {
  it('lists the exams with what they bring and the learner trace (ST-C-EXAM-LIST-LOADED, -IN-PROGRESS, ACT-C-EXAM-LIST-OPEN)', async () => {
    await renderWithRouter(<ExamListView {...props()} />)
    const row = await screen.findByRole('link', { name: /TOPIK II kỳ 96.*50 câu, 70 phút\. Có lời giải, Có lời thoại.*Đang làm/s })
    expect(row).toHaveAttribute('href', '/exams/e1')
    expect(screen.getByRole('link', { name: 'Luyện thi' })).toHaveAttribute('href', '/exams')
  })

  it('names each kind with its count and switches kind (ST-C-EXAM-LIST-KIND, ACT-C-EXAM-LIST-KIND)', async () => {
    const onKindChange = vi.fn()
    await renderWithRouter(<ExamListView {...props({ onKindChange })} />)
    await userEvent.click(await screen.findByRole('tab', { name: 'Đề luyện tập (3)' }))
    expect(onKindChange).toHaveBeenCalledWith('practice')
  })

  it('filters by skill with counts (ST-C-EXAM-LIST-FILTERED, ACT-C-EXAM-LIST-FILTER-SKILL)', async () => {
    const onSkillChange = vi.fn()
    await renderWithRouter(<ExamListView {...props({ onSkillChange })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Đọc (1)' }))
    expect(onSkillChange).toHaveBeenCalledWith('reading')
  })

  it('says a kind has no exam, and a failed read (ST-C-EXAM-LIST-EMPTY, -ERROR)', async () => {
    const empty = await renderWithRouter(<ExamListView {...props({ exams: [], kind: 'practice' })} />)
    expect(await screen.findByText('Dạng đề này chưa có đề luyện tập nào đang mở.')).toBeInTheDocument()
    assertScreenContracts(empty.container)
    empty.unmount()
    const error = await renderWithRouter(<ExamListView {...props({ status: 'error' })} />)
    expect(await screen.findByText('Không tải được danh sách đề')).toBeInTheDocument()
    expect(screen.getByText('Không tải được. Thử lại sau ít phút.')).toBeInTheDocument()
    assertScreenContracts(error.container)
    error.unmount()
    const loading = await renderWithRouter(<ExamListView {...props({ status: 'loading' })} />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    assertScreenContracts(loading.container)
  })

  it('uses an Obsidian Sapphire stage with blank-line ExamPaper sm, floating filter card, and equal-height Bento exam cards', async () => {
    const { container } = await renderWithRouter(<ExamListView {...props()} />)
    await screen.findByRole('link', { name: /TOPIK II kỳ 96/ })
    expect(container.querySelector('[data-slot="stage-page-shell"]')).toHaveClass('bg-surface-tint')
    expect(container.querySelector('[data-part="band"]')).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-exam')
    const sheet = screen.getByRole('img', { name: 'Tờ đề TOPIK II' })
    expect(sheet).toHaveAttribute('data-size', 'sm')
    expect(sheet).not.toHaveTextContent('TOPIK')
    expect(container.querySelector('[data-filter-bar]')).toHaveClass('bg-surface-raised', 'shadow-popover-elevated')
    expect(container.querySelector('[data-part="rows"]')).toHaveClass('grid', 'md:grid-cols-2')
    expect(container.querySelector('[data-part="rows/row"]')).toHaveClass('h-full', 'bg-surface-raised', 'shadow-card-rest')
    assertScreenContracts(container)
  })
})
