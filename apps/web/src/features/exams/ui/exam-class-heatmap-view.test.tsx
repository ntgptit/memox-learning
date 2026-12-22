import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ClassExamVersion } from '../data/exam-class-heatmap'
import { heatmapCells, pickRemediationRefs, summarizeClassHeatmap } from '../domain/class-heatmap'

import { ExamClassHeatmapView, type ExamClassHeatmapViewProps } from './exam-class-heatmap-view'

const QUESTIONS = [
  { versionId: 'v-1', ref: 'q1', number: 1, skill: 'reading', attemptCount: 10, wrongCount: 7, blankCount: 1, wrongRate: 0.7 },
  { versionId: 'v-1', ref: 'q2', number: 2, skill: 'reading', attemptCount: 10, wrongCount: 4, blankCount: 0, wrongRate: 0.4 },
  { versionId: 'v-1', ref: 'q3', number: 3, skill: 'listening', attemptCount: 10, wrongCount: 1, blankCount: 0, wrongRate: 0.1 },
]

const VERSIONS: readonly ClassExamVersion[] = [
  { versionId: 'v-1', examId: 'ex-1', examTitle: 'TOPIK I Đề 1', versionNumber: 1, available: true },
  { versionId: 'v-2', examId: 'ex-2', examTitle: 'TOPIK I Đề 2', versionNumber: 2, available: false },
]

function makeProps(overrides: Partial<ExamClassHeatmapViewProps> = {}): ExamClassHeatmapViewProps {
  return {
    classId: 'cls-1',
    status: 'ready',
    online: true,
    versionId: null,
    versions: VERSIONS,
    onVersionChange: vi.fn(),
    cells: heatmapCells(QUESTIONS),
    summary: summarizeClassHeatmap(QUESTIONS),
    suggestion: pickRemediationRefs(QUESTIONS),
    studentsNeedingHelp: [{ userId: 'u-1', displayName: 'Trần Bảo', attemptCount: 3, averagePercent: 48, weakestSkill: 'reading' }],
    remediations: [],
    assigning: false,
    failed: false,
    onAssign: vi.fn(async () => 'rem-1'),
    onRetry: vi.fn(),
    ...overrides,
  }
}

describe('ExamClassHeatmapView (SCR-C-TEACH-CLASS-HEATMAP)', () => {
  it('renders heatmap tiles, localized skill labels, and submits 1-click remediation drill', async () => {
    const onAssign = vi.fn(async () => 'rem-1')
    const { container } = await renderWithRouter(<ExamClassHeatmapView {...makeProps({ onAssign })} />)

    expect(await screen.findByRole('heading', { name: 'Bản đồ điểm yếu của lớp' })).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.getByText('Trần Bảo')).toBeInTheDocument()
    expect(screen.getByLabelText('TOPIK I Đề 1 (v1) · Câu 1, sai 70%')).toBeInTheDocument()

    const titleInput = screen.getByPlaceholderText('VD: Ôn câu hay sai')
    fireEvent.change(titleInput, { target: { value: 'Ôn câu 1-2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Giao bộ ôn tập ngay' }))

    expect(onAssign).toHaveBeenCalledWith({
      versionId: 'v-1',
      title: 'Ôn câu 1-2',
      questionRefs: ['q1', 'q2'],
      dueAt: null,
    })
  })

  it('resets selection when clicking a cell from a different version and compares versionId + ref', async () => {
    const multiVersionQuestions = [
      { versionId: 'v-1', ref: 'q1', number: 1, skill: 'reading', attemptCount: 10, wrongCount: 8, blankCount: 0, wrongRate: 0.8 },
      { versionId: 'v-2', ref: 'q1', number: 1, skill: 'reading', attemptCount: 10, wrongCount: 5, blankCount: 0, wrongRate: 0.5 },
    ]
    const { container } = await renderWithRouter(
      <ExamClassHeatmapView
        {...makeProps({
          cells: heatmapCells(multiVersionQuestions),
          summary: summarizeClassHeatmap(multiVersionQuestions),
          suggestion: { versionId: 'v-1', refs: ['q1'] },
        })}
      />,
    )

    const v1Cell = await screen.findByLabelText('TOPIK I Đề 1 (v1) · Câu 1, sai 80%')
    assertScreenContracts(container)
    const v2Cell = screen.getByLabelText('TOPIK I Đề 2 (v2) · Đã ngừng xuất bản · Câu 1, sai 50%')
    expect(v1Cell).toHaveAttribute('aria-pressed', 'true')
    expect(v2Cell).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(v2Cell)
    expect(v1Cell).toHaveAttribute('aria-pressed', 'false')
    expect(v2Cell).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Giao bộ ôn tập ngay' })).toBeDisabled()
  })

  it('fails closed and disables assignment when selected version metadata is missing', async () => {
    const onAssign = vi.fn(async () => 'rem-1')
    const { container } = await renderWithRouter(
      <ExamClassHeatmapView
        {...makeProps({
          versions: [],
          onAssign,
        })}
      />,
    )

    const titleInput = await screen.findByPlaceholderText('VD: Ôn câu hay sai')
    assertScreenContracts(container)
    fireEvent.change(titleInput, { target: { value: 'Ôn câu 1-2' } })
    const assignBtn = screen.getByRole('button', { name: 'Giao bộ ôn tập ngay' })
    expect(assignBtn).toBeDisabled()
    fireEvent.click(assignBtn)
    expect(onAssign).not.toHaveBeenCalled()
  })

  it('keeps readable version selector visible even when filtered result is empty', async () => {
    const { container } = await renderWithRouter(
      <ExamClassHeatmapView
        {...makeProps({
          versionId: 'v-2',
          cells: [],
          summary: null,
          suggestion: null,
        })}
      />,
    )
    expect(await screen.findByText('Chưa có dữ liệu bài thi của lớp')).toBeInTheDocument()
    assertScreenContracts(container)
    const trigger = screen.getByRole('combobox', { name: 'Lọc theo đề thi' })
    expect(trigger).toHaveTextContent('TOPIK I Đề 2 (v2)')
    expect(trigger).not.toHaveTextContent('v-2')
  })
})
