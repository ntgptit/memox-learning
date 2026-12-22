import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ExamTrialsView, type ExamTrialsViewProps } from './exam-trials-view'

const choice = { mode: 'mock' as const, skill: null, questions: 70, seconds: 6000, points: 200 }

function props(overrides: Partial<ExamTrialsViewProps> = {}): ExamTrialsViewProps {
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    title: 'Đề kiểm tra giữa kỳ',
    back: { to: '/teach/exams/$examId', params: { examId: 'e1' } },
    listFailed: false,
    trials: [
      { attemptId: 't2', number: 2, mode: 'mock', skill: null, running: false, onDraft: true, version: 0, startedAt: '2026-12-10T07:10:00Z', durationMs: 5_280_000, score: { value: 61, max: 70 }, link: { to: '/teach/exams/$examId/trials/$attemptId/result', params: { examId: 'e1', attemptId: 't2' } } },
      { attemptId: 't1', number: 1, mode: 'mock', skill: null, running: true, onDraft: false, version: 2, startedAt: '2026-12-09T07:10:00Z', durationMs: null, score: null, link: { to: '/teach/exams/$examId/trials/$attemptId', params: { examId: 'e1', attemptId: 't1' } } },
    ],
    canStart: true,
    onStartRequest: vi.fn(),
    starting: false,
    startError: null,
    startDialog: { open: false, onOpenChange: vi.fn(), choices: [choice], initial: choice, onStart: vi.fn(), pending: false, error: null },
    ...overrides,
  }
}

describe('ExamTrialsView (S52, SCR-C-TEACH-TRIALS)', () => {
  it('lists the trials with their version tag, reviewing a closed one and resuming a running one (ST-C-TEACH-TRIALS-LOADED, -VERSION-TAG, ACT-C-TEACH-TRIALS-OPEN)', async () => {
    const { container } = await renderWithRouter(<ExamTrialsView {...props()} />)
    expect(await screen.findByRole('link', { name: /Lượt thử 2.*Bản nháp.*61 \/ 70.*Xem lại/s })).toHaveAttribute('href', '/teach/exams/e1/trials/t2/result')
    assertScreenContracts(container)
    expect(screen.getByRole('link', { name: /Lượt thử 1.*Bản 2.*Làm tiếp/s })).toHaveAttribute('href', '/teach/exams/e1/trials/t1')
    expect(screen.getByRole('link', { name: 'Đề kiểm tra giữa kỳ' })).toHaveAttribute('href', '/teach/exams/e1')
    expect(screen.getByRole('heading', { level: 2, name: 'Lịch sử thử đề' })).toBeInTheDocument()
    expect(screen.getAllByText('2 lượt thử').length).toBeGreaterThanOrEqual(1)
  })

  it('starts a trial in the exam kind\'s mode (ACT-C-TEACH-TRIALS-START)', async () => {
    const onStartRequest = vi.fn()
    const first = await renderWithRouter(<ExamTrialsView {...props({ onStartRequest })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thử đề mới' }))
    expect(onStartRequest).toHaveBeenCalled()
    first.unmount()
    const onStart = vi.fn()
    await renderWithRouter(<ExamTrialsView {...props({ startDialog: { ...props().startDialog, open: true, onStart } })} />)
    const dialog = await screen.findByRole('dialog', { name: 'Làm bài' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Bắt đầu' }))
    expect(onStart).toHaveBeenCalledWith(choice)
  })

  it('says nothing can be tried, no trial yet, the list failed, the start failed (ST-C-TEACH-TRIALS-NO-VERSION, -EMPTY, -LIST-FAILED, -START-FAILED)', async () => {
    const first = await renderWithRouter(<ExamTrialsView {...props({ canStart: false, trials: [] })} />)
    expect(await screen.findByText('Đề chưa có câu hỏi nào để thử.')).toBeInTheDocument()
    expect(screen.getByText('Bạn chưa thử đề này.')).toBeInTheDocument()
    first.unmount()
    await renderWithRouter(<ExamTrialsView {...props({ listFailed: true, startError: 'Không bắt đầu được lượt thử. Thử lại sau.' })} />)
    expect(await screen.findByText('Không tải được các lượt thử')).toBeInTheDocument()
    expect(screen.getByText('Không bắt đầu được lượt thử. Thử lại sau.')).toBeInTheDocument()
  })

  it('shows not found and a failed read (ST-C-TEACH-TRIALS-NOT-FOUND, -ERROR)', async () => {
    const first = await renderWithRouter(<ExamTrialsView {...props({ status: 'notFound' })} />)
    expect(await screen.findByText('Không tìm thấy đề này')).toBeInTheDocument()
    first.unmount()
    await renderWithRouter(<ExamTrialsView {...props({ status: 'error' })} />)
    expect(await screen.findByText('Không tải được đề thi')).toBeInTheDocument()
  })
})
