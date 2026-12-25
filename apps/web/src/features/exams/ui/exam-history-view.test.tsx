import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AttemptRow, ExamFormat } from '../data/exam-catalogue'

import { ExamHistoryView, type ExamHistoryViewProps } from './exam-history-view'

const formats: ExamFormat[] = [
  { id: 'f1', code: 'topik-i', name: 'TOPIK I', skills: ['listening', 'reading'], levelMin: 1, levelMax: 2, examCount: 2 },
  { id: 'f2', code: 'topik-ii', name: 'TOPIK II', skills: ['listening', 'reading'], levelMin: 3, levelMax: 6, examCount: 2 },
]
const row: AttemptRow = {
  attemptId: 'a1',
  examId: 'e1',
  examTitle: 'TOPIK I kỳ 99',
  versionId: 'v1',
  version: 1,
  isCurrentVersion: false,
  mode: 'mock',
  skill: null,
  status: 'submitted',
  startedAt: '2026-11-21T09:00:00Z',
  deadlineAt: null,
  submittedAt: '2026-11-21T10:40:00Z',
  totalScore: 142,
  maxScore: 200,
  correctCount: 50,
  answeredCount: 60,
  questionCount: 70,
  level: 2,
  durationMs: 6_000_000,
}

function props(overrides: Partial<ExamHistoryViewProps> = {}): ExamHistoryViewProps {
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    formats,
    formatId: 'f1',
    onFormatChange: vi.fn(),
    scope: 'full',
    onScopeChange: vi.fn(),
    closed: [row],
    running: [{ attemptId: 'a9', title: 'TOPIK I kỳ 102', mode: 'mock', skill: null, answered: 3, total: 70, minutesLeft: 20 }],
    figures: { best: 168, average: 155, maxScore: 200, change: 13, otherScale: new Set() },
    ...overrides,
  }
}

describe('ExamHistoryView (S30, SCR-C-EXAM-HISTORY)', () => {
  it('shows the figures and every closed attempt with its level, older version and score (ST-C-EXAM-HISTORY-LOADED, ACT-C-EXAM-HISTORY-OPEN)', async () => {
    await renderWithRouter(<ExamHistoryView {...props()} />)
    expect(await screen.findByText('+13')).toBeInTheDocument()
    expect(screen.getByText('168/200')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: /TOPIK I kỳ 99.*Làm bài thi cả đề, 1 giờ 40 phút.*Bản đề cũ.*Cấp 2.*142 \/ 200/s })
    expect(link).toHaveAttribute('href', '/exams/attempts/a1/result')
  })

  it('says in progress once, in the heading of the running group, not again on each row (ST-C-EXAM-HISTORY-IN-PROGRESS)', async () => {
    await renderWithRouter(<ExamHistoryView {...props()} />)
    await screen.findByRole('link', { name: 'Làm tiếp TOPIK I kỳ 102' })
    expect(screen.getAllByText('Đang làm dở')).toEqual([screen.getByRole('heading', { name: 'Đang làm dở' })])
  })

  it('shows no level badge for a mock below the first level stored as level 0', async () => {
    await renderWithRouter(<ExamHistoryView {...props({ closed: [{ ...row, totalScore: 10, level: 0 }] })} />)
    const link = await screen.findByRole('link', { name: /TOPIK I kỳ 99/ })
    expect(link).not.toHaveTextContent('Cấp 0')
  })

  it('says how many attempts were graded on another scale and marks them (ST-C-EXAM-HISTORY-OTHER-SCALE, TPK-HIS-03)', async () => {
    await renderWithRouter(<ExamHistoryView {...props({ figures: { best: 168, average: 155, maxScore: 200, change: 13, otherScale: new Set(['a1']) } })} />)
    expect(await screen.findByText('1 lượt được chấm theo cấu trúc đề hoặc thang điểm khác lượt gần nhất, nên điểm không hoàn toàn cùng thang.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /TOPIK I kỳ 99.*Thang điểm khác/s })).toBeInTheDocument()
  })

  it('offers to resume an attempt still running (ST-C-EXAM-HISTORY-IN-PROGRESS)', async () => {
    await renderWithRouter(<ExamHistoryView {...props()} />)
    expect(await screen.findByRole('link', { name: 'Làm tiếp TOPIK I kỳ 102' })).toHaveAttribute('href', '/exams/attempts/a9')
  })

  it('changes the format and the scope (ACT-C-EXAM-HISTORY-FORMAT)', async () => {
    const onFormatChange = vi.fn()
    const onScopeChange = vi.fn()
    await renderWithRouter(<ExamHistoryView {...props({ onFormatChange, onScopeChange })} />)
    await userEvent.click(await screen.findByRole('tab', { name: 'TOPIK II' }))
    expect(onFormatChange).toHaveBeenCalledWith('f2')
    await userEvent.click(screen.getByRole('button', { name: 'Đọc' }))
    expect(onScopeChange).toHaveBeenCalledWith('reading')
  })

  it('shows the empty and error states (ST-C-EXAM-HISTORY-EMPTY, -ERROR)', async () => {
    const emptyView = await renderWithRouter(<ExamHistoryView {...props({ closed: [], running: [], figures: null })} />)
    expect(await screen.findByText('Chưa có lượt thi nào')).toBeInTheDocument()
    assertScreenContracts(emptyView.container)
    emptyView.unmount()
    const errorView = await renderWithRouter(<ExamHistoryView {...props({ status: 'error' })} />)
    expect(await screen.findByText('Không tải được lịch sử thi')).toBeInTheDocument()
    assertScreenContracts(errorView.container)
  })

  it('uses a flat bg-background canvas with flat KPI strip, flat filter bar, and MiniTrophy divider rows', async () => {
    const { container, unmount } = await renderWithRouter(<ExamHistoryView {...props()} />)
    await screen.findByText('+13')
    expect(container.firstElementChild).toHaveClass('bg-background')
    const filterBar = container.querySelector('[data-filter-bar]')
    expect(filterBar).not.toBeNull()
    expect(filterBar).not.toHaveClass('bg-surface-raised')
    expect(container.querySelector('[data-part="sec/rows"] [data-slot="mini-trophy"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(container)
    unmount()
    const loading = await renderWithRouter(<ExamHistoryView {...props({ status: 'loading' })} />)
    expect(loading.container.querySelector('[data-slot="skeleton"]')).not.toBeNull()
    expect(loading.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(loading.container)
  })
})
