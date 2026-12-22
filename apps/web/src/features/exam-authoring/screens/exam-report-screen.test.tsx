import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamVersionReport } from '../data/exam-report-admin'

import { ExamReportScreen } from './exam-report-screen'

const rpc = vi.hoisted(() => ({ readExamReport: vi.fn(), getExam: vi.fn() }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => ({}) }))
vi.mock('../data/exam-report-admin', () => ({ readExamReport: rpc.readExamReport }))
vi.mock('../data/exam-builder-admin', async (original) => ({ ...(await original<typeof import('../data/exam-builder-admin')>()), getExam: rpc.getExam }))

const version = (id: string, number: number, change: Partial<ExamVersionReport> = {}): ExamVersionReport => ({
  versionId: id, version: number, unpublishedAt: null, attempts: 10, finished: 8, mockFinished: 6, practiceFinished: 2, averageScore: 70.25, bestScore: 95, firstNumber: 1,
  questions: { q1: { answered: 8, correct: 7 }, q2: { answered: 8, correct: 2 } }, ...change,
})

beforeEach(() => {
  vi.resetAllMocks()
  rpc.getExam.mockResolvedValue(null)
})

describe('ExamReportScreen (SCR-A-EXAM-REPORT)', () => {
  it('shows the totals of the newest version and the right answers per question, each opening the review there (ST-A-EXAM-REPORT-LOADED, ACT-A-EXAM-REPORT-OPEN)', async () => {
    rpc.readExamReport.mockResolvedValue([version('v2', 2), version('v1', 1, { unpublishedAt: '2026-12-01T00:00:00Z' })])
    const { container } = await renderWithRouter(<ExamReportScreen examId="e1" />, '/admin/exams/e1/report')
    expect(await screen.findByText('70,3')).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.getByText('95')).toBeInTheDocument()
    const rows = screen.getByRole('heading', { name: 'Tỉ lệ đúng từng câu' }).closest('section')
    expect(rows).not.toBeNull()
    const second = within(rows as HTMLElement).getByRole('link', { name: /Câu 2/ })
    expect(second).toHaveAttribute('href', '/admin/exams/e1/review?version=v2&q=2')
    expect(within(second).getByText('khó')).toBeInTheDocument()
  })

  it('picks another version and filters the hard questions (ACT-A-EXAM-REPORT-VERSION)', async () => {
    rpc.readExamReport.mockResolvedValue([version('v2', 2), version('v1', 1, { finished: 0, questions: {} })])
    await renderWithRouter(<ExamReportScreen examId="e1" />, '/admin/exams/e1/report')
    await userEvent.click(await screen.findByRole('button', { name: 'Chỉ câu khó (1)' }))
    expect(screen.queryByRole('link', { name: /Câu 1/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /Phiên bản 1/ }))
    expect(screen.getByText('Chưa có bài nộp nào.')).toBeInTheDocument()
  })

  it('says when no version was published, and a failed read with a retry (ST-A-EXAM-REPORT-EMPTY, -ERROR)', async () => {
    rpc.readExamReport.mockRejectedValue(new Error('down'))
    await renderWithRouter(<ExamReportScreen examId="e1" />, '/admin/exams/e1/report')
    await screen.findByRole('button', { name: 'Thử lại' })
    expect(screen.getByText('Chưa tải được báo cáo. Chỉ admin xem được báo cáo.')).toBeInTheDocument()
    rpc.readExamReport.mockResolvedValue([])
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Đề chưa có phiên bản nào được phát hành.')).toBeInTheDocument()
  })
})
