import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamFormat, PublishedExam } from '../data/exam-catalogue'
import type { MyRemediation } from '../data/exam-class-heatmap'

import { ExamHubView, type ExamHubViewProps } from './exam-hub-view'

const format: ExamFormat = { id: 'f1', code: 'topik-i', name: 'TOPIK I', skills: ['listening', 'reading'], levelMin: 1, levelMax: 2, examCount: 2 }
const secondFormat: ExamFormat = { ...format, id: 'f2', code: 'topik-ii', name: 'TOPIK II', levelMin: 3, levelMax: 6 }
const reading = { skill: 'reading' as const, questionCount: 40, durationSeconds: 3600, maxScore: 100 }
const listening = { skill: 'listening' as const, questionCount: 30, durationSeconds: 2400, maxScore: 100 }
const exam: PublishedExam = {
  examId: 'e1',
  versionId: 'v1',
  code: '102',
  title: 'TOPIK I kỳ 102',
  kind: 'test',
  sections: [reading],
  features: { explanations: true, transcripts: false, vocabularyDeckId: null },
  questionCount: 40,
  myAttempts: 2,
  myBest: { score: 87, max: 100 },
  myOpenAttempts: 0,
}
const practice: PublishedExam = { ...exam, examId: 'p1', kind: 'practice', title: 'Đề luyện tập 05', myAttempts: 0, myBest: null }
const drill: MyRemediation = {
  id: 'r1',
  classId: 'c1',
  className: 'Lớp 2A',
  title: 'Ôn điểm yếu tuần 3',
  examId: 'e1',
  examTitle: 'TOPIK I kỳ 102',
  versionId: 'v1',
  questionRefs: ['q1', 'q2'],
  questions: [],
  dueAt: null,
  createdBy: 't1',
  createdAt: '2026-12-20T00:00:00Z',
}

function props(overrides: Partial<ExamHubViewProps> = {}): ExamHubViewProps {
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    formats: [format, secondFormat],
    stage: { kind: 'resume', attempt: { attemptId: 'a1', title: 'TOPIK I kỳ 101', mode: 'mock', skill: null, answered: 23, total: 70, minutesLeft: 38 }, others: 1 },
    tests: { items: [exam], moreFormatId: null, hidden: 0 },
    practices: { items: [practice], moreFormatId: 'f1', hidden: 0 },
    closedCount: 3,
    remediations: [drill],
    readinessFormat: format,
    onSaveTarget: vi.fn(async () => undefined),
    ...overrides,
  }
}

const bands = (container: HTMLElement) => container.querySelectorAll('[data-part="band"]')

describe('ExamHubView (S23, SCR-C-EXAM-HUB)', () => {
  it('reads the one task first, then the ways to practise, the exam types, the drills, the goal, the lists and the history', async () => {
    const { container } = await renderWithRouter(<ExamHubView {...props()} />)
    await screen.findByRole('heading', { level: 1, name: 'Luyện thi' })
    const order = [
      bands(container)[0]!,
      screen.getByRole('navigation', { name: 'Cách luyện' }),
      screen.getByRole('region', { name: 'Chọn loại đề' }),
      screen.getByRole('region', { name: 'Bài ôn tập từ giáo viên' }),
      screen.getByRole('region', { name: 'Đặt mục tiêu và ngày thi' }),
      screen.getByRole('region', { name: 'Đề thi mới nhất' }),
      screen.getByRole('region', { name: 'Đề luyện tập' }),
      screen.getByRole('link', { name: /Lịch sử thi/ }),
    ]
    for (const [index, block] of order.slice(1).entries()) {
      expect(order[index]!.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING, `block ${index + 2}`).toBeTruthy()
    }
  })

  it('has one focal point: one dark block with the only filled button, and no raised card or tray (owner 2026-12-23)', async () => {
    const { container } = await renderWithRouter(<ExamHubView {...props()} />)
    expect(await screen.findByRole('link', { name: 'Làm tiếp TOPIK I kỳ 101' })).toHaveAttribute('href', '/exams/attempts/a1')
    expect(bands(container)).toHaveLength(1)
    expect(container.querySelectorAll('[data-primary-action]')).toHaveLength(1)
    expect(bands(container)[0]).toContainElement(container.querySelector('[data-primary-action]'))
    expect(container.querySelector('[data-surface]')).toBeNull()
    assertScreenContracts(container)
  })

  it('puts the exam types right under the dark block below 1024 px and the ways to practise beside it from there', async () => {
    await renderWithRouter(<ExamHubView {...props()} />)
    const shortcuts = await screen.findByRole('navigation', { name: 'Cách luyện' })
    expect(shortcuts).toHaveClass('max-lg:order-last')
    expect(within(shortcuts).getByRole('list')).toHaveClass('lg:flex-col')
  })

  it('keeps the dark block beside the ways to practise when no exam is published yet', async () => {
    const { container } = await renderWithRouter(<ExamHubView {...props({ stage: null })} />)
    const shortcuts = await screen.findByRole('navigation', { name: 'Cách luyện' })
    expect(bands(container)).toHaveLength(1)
    expect(bands(container)[0]).toHaveTextContent('Chưa có đề thi nào')
    expect(within(shortcuts).getByRole('list')).toHaveClass('lg:flex-col')
    assertScreenContracts(container)
  })

  it('lists the exam types, each opening its exams (ACT-C-EXAM-HUB-FORMAT, ST-C-EXAM-HUB-FORMATS)', async () => {
    await renderWithRouter(<ExamHubView {...props()} />)
    const types = within(await screen.findByRole('region', { name: 'Chọn loại đề' })).getAllByRole('link')
    expect(types.map((link) => link.getAttribute('href'))).toEqual(['/exams/formats/f1', '/exams/formats/f2'])
    expect(types[1]).toHaveTextContent('TOPIK II')
  })

  it('stacks the exam types on a phone and puts two side by side from 768 px (owner 2026-12-23)', async () => {
    await renderWithRouter(<ExamHubView {...props()} />)
    const types = within(await screen.findByRole('region', { name: 'Chọn loại đề' })).getByRole('list')
    expect(types).toHaveClass('grid-cols-1', 'md:grid-cols-2', 'md:*:last:odd:col-span-2', 'large-type:max-lg:grid-cols-1')
    expect(types).not.toHaveClass('grid-cols-2')
    expect(types).not.toHaveClass('*:last:odd:col-span-2')
  })

  it('opens the goal dialog from the invitation', async () => {
    await renderWithRouter(<ExamHubView {...props()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Đặt mục tiêu' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('lists a few exams with their size and the learner trace, no skill chip, ending with a chevron', async () => {
    const { container } = await renderWithRouter(<ExamHubView {...props()} />)
    const row = await screen.findByRole('link', { name: /TOPIK I kỳ 102.*40 câu, 60 phút.*2 lượt, cao nhất 87/s })
    expect(row).toHaveAttribute('href', '/exams/e1')
    expect(row).not.toHaveTextContent('Đọc')
    expect(row.lastElementChild?.tagName.toLowerCase()).toBe('svg')
    expect(container.querySelector('[data-part="g2/rows/row/go"]')).toBe(row.lastElementChild)
    expect(within(screen.getByRole('region', { name: 'Đề luyện tập' })).getByRole('link', { name: /Đề luyện tập 05.*Chưa làm/s })).toBeInTheDocument()
  })

  it('puts the two lists under each other on a tablet at the largest text size, where half the width breaks their titles', async () => {
    const { container } = await renderWithRouter(<ExamHubView {...props()} />)
    await screen.findByRole('heading', { name: 'Đề luyện tập' })
    expect(container.querySelector('[data-part="g2"]')).toHaveClass('md:grid-cols-2', 'large-type:max-lg:grid-cols-1', 'large-type:max-lg:*:only:col-span-1')
  })

  it('leads to the whole list of the one type, or says where it is when the exams span several types', async () => {
    await renderWithRouter(<ExamHubView {...props({ tests: { items: [exam], moreFormatId: null, hidden: 5 } })} />)
    expect(await screen.findByText('Các đề thi mới nhất. Đủ danh sách ở từng loại đề phía trên')).toBeInTheDocument()
    const more = screen.getAllByRole('link', { name: /Xem thêm/ })
    expect(more).toHaveLength(1)
    const url = new URL(more[0]!.getAttribute('href') ?? '', 'http://x')
    expect(url.pathname).toBe('/exams/formats/f1')
    expect(url.searchParams.get('tab')).toBe('practice')
  })

  it('filters the newest exams by skill when both skills have one', async () => {
    const heard: PublishedExam = { ...exam, examId: 'e2', title: 'TOPIK I kỳ 99', sections: [listening] }
    await renderWithRouter(<ExamHubView {...props({ tests: { items: [exam, heard], moreFormatId: null, hidden: 0 } })} />)
    const tests = within(await screen.findByRole('region', { name: 'Đề thi mới nhất' }))
    expect(tests.getAllByRole('listitem')).toHaveLength(2)
    fireEvent.click(tests.getByRole('button', { name: 'Nghe' }))
    expect(tests.getAllByRole('listitem').map((item) => item.textContent)).toEqual([expect.stringContaining('TOPIK I kỳ 99')])
  })

  it('has one way into the history, the last row of the page with its count (ACT-C-EXAM-HUB-HISTORY, 2026-12-12)', async () => {
    await renderWithRouter(<ExamHubView {...props()} />)
    const links = await screen.findAllByRole('link', { name: /Lịch sử thi/ })
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAttribute('href', '/exams/history')
    expect(links[0]).toHaveTextContent('3 bài đã nộp')
    expect(screen.getAllByRole('link').at(-1)).toBe(links[0])
  })

  it('keeps the dark block while it loads, with one status and nothing to press in it (ST-C-EXAM-HUB-LOADING)', async () => {
    const { container } = await renderWithRouter(<ExamHubView {...props({ status: 'loading', formats: [], stage: null })} />)
    const status = await screen.findByRole('status', { name: 'Đang tải…' })
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(bands(container)).toHaveLength(1)
    expect(bands(container)[0]).toBe(status)
    expect(container.querySelector('[data-primary-action]')).toBeNull()
    expect(container.firstElementChild).toHaveAttribute('data-launch-state', 'loading')
    assertScreenContracts(container)
  })

  it('says a failed read or an empty catalogue in the dark block, each with its one way on (ST-C-EXAM-HUB-ERROR, -EMPTY, -OFFLINE)', async () => {
    const onRetry = vi.fn()
    const { container, unmount } = await renderWithRouter(<ExamHubView {...props({ status: 'error', online: false, onRetry, formats: [], stage: null })} />)
    expect(await screen.findByText('Không tải được khu luyện thi')).toBeInTheDocument()
    expect(screen.getByText('Cần có kết nối mạng. Kiểm tra mạng rồi thử lại.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalledOnce()
    expect(bands(container)).toHaveLength(1)
    expect(bands(container)[0]).toHaveClass('bg-stage-exam')
    expect(bands(container)[0]).toContainElement(screen.getByRole('button', { name: 'Thử lại' }))
    expect(container.firstElementChild).toHaveAttribute('data-launch-state', 'error')
    assertScreenContracts(container)
    unmount()
    const empty = await renderWithRouter(<ExamHubView {...props({ formats: [], stage: null })} />)
    expect(await screen.findByText('Chưa có đề thi nào')).toBeInTheDocument()
    expect(bands(empty.container)).toHaveLength(1)
    expect(bands(empty.container)[0]!.querySelector('[data-slot="cover-illustration"][data-key="12"]')).not.toBeNull()
    expect(bands(empty.container)[0]).toContainElement(screen.getByRole('link', { name: 'Vào trang Học' }))
    expect(screen.queryByRole('navigation', { name: 'Cách luyện' })).toBeNull()
    assertScreenContracts(empty.container)
  })
})
