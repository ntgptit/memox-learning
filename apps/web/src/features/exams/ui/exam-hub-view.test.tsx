import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamFormat, PublishedExam } from '../data/exam-catalogue'

import { ExamHubView, type ExamHubViewProps } from './exam-hub-view'

const format: ExamFormat = { id: 'f1', code: 'topik-i', name: 'TOPIK I', skills: ['listening', 'reading'], levelMin: 1, levelMax: 2, examCount: 2 }
const exam: PublishedExam = {
  examId: 'e1',
  versionId: 'v1',
  code: '102',
  title: 'TOPIK I kỳ 102',
  kind: 'test',
  sections: [{ skill: 'reading', questionCount: 40, durationSeconds: 3600, maxScore: 100 }],
  features: { explanations: true, transcripts: false, vocabularyDeckId: null },
  questionCount: 40,
  myAttempts: 2,
  myBest: { score: 87, max: 100 },
  myOpenAttempts: 0,
}

function props(overrides: Partial<ExamHubViewProps> = {}): ExamHubViewProps {
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    formats: [format],
    open: [{ attemptId: 'a1', title: 'TOPIK I kỳ 101', mode: 'mock', skill: null, answered: 23, total: 70, minutesLeft: 38 }],
    openTotal: 2,
    tests: { items: [exam], moreFormatId: 'f1', hidden: 0 },
    practices: { items: [], moreFormatId: null, hidden: 0 },
    closedCount: 3,
    ...overrides,
  }
}

describe('ExamHubView (S23, SCR-C-EXAM-HUB)', () => {
  it('lists the formats, each opening its exams (ACT-C-EXAM-HUB-FORMAT, ST-C-EXAM-HUB-LOADED)', async () => {
    await renderWithRouter(<ExamHubView {...props()} />)
    const card = await screen.findByRole('link', { name: /TOPIK I\b.*Cấp 1–2/s })
    expect(card).toHaveAttribute('href', '/exams/formats/f1')
  })

  it('marks the text of every format card with one data-slot, its parts as direct children', async () => {
    const second: ExamFormat = { ...format, id: 'f2', code: 'topik-ii', name: 'TOPIK II', levelMin: 3, levelMax: 6 }
    const { container } = await renderWithRouter(<ExamHubView {...props({ formats: [format, second] })} />)
    await screen.findByRole('link', { name: /TOPIK II\b.*Cấp 3–6/s })
    const bodies = [...container.querySelectorAll('[data-slot="exam-format-card-body"]')]
    expect(bodies).toHaveLength(2)
    expect([...bodies[0]!.children].map((child) => child.getAttribute('data-part'))).toEqual(['band/g2/fmt/stack/h2', 'band/g2/fmt/stack/meta', 'band/g2/fmt/stack/cl', 'band/g2/fmt/stack/meta-2', 'band/g2/fmt/stack/more'])
  })

  it('draws the format sheet with grey lines only: no invented question (24.2e review), no word repeating the card title beside it (2026-12-12)', async () => {
    const { container } = await renderWithRouter(<ExamHubView {...props()} />)
    const sheet = await screen.findByRole('img', { name: 'Tờ đề TOPIK I' })
    expect(sheet).not.toHaveTextContent('TOPIK')
    expect(sheet).not.toHaveTextContent('Nghe')
    expect(sheet.querySelector('[data-blank-line]')).not.toBeNull()
    expect(sheet.querySelector('[lang="ko"]')).toBeNull()
    expect(container.querySelector('[data-chosen]')).toBeNull()
  })

  it('offers to resume a running attempt and to see them all (ST-C-EXAM-HUB-IN-PROGRESS, ACT-C-EXAM-HUB-RESUME, -SEE-ALL-OPEN)', async () => {
    await renderWithRouter(<ExamHubView {...props()} />)
    expect(await screen.findByRole('link', { name: 'Làm tiếp TOPIK I kỳ 101' })).toHaveAttribute('href', '/exams/attempts/a1')
    expect(screen.getByText(/Làm bài thi cả đề, đã trả lời 23 trên 70\. Còn 38 phút/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem tất cả bài đang làm dở' })).toHaveAttribute('href', '/exams/open')
  })

  it('drops "Tất cả" when every attempt in progress is already listed', async () => {
    await renderWithRouter(<ExamHubView {...props({ openTotal: 1 })} />)
    await screen.findByRole('link', { name: 'Làm tiếp TOPIK I kỳ 101' })
    expect(screen.queryByRole('link', { name: 'Xem tất cả bài đang làm dở' })).toBeNull()
  })

  it('has one way into the history, the row at the end with its count, no extra button in the band (2026-12-12)', async () => {
    await renderWithRouter(<ExamHubView {...props()} />)
    const links = await screen.findAllByRole('link', { name: /Lịch sử thi/ })
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveTextContent('3 bài đã nộp')
    expect(links[0]).not.toHaveTextContent('nộp.')
    expect(links[0]).not.toHaveTextContent('›')
    expect(links[0]!.querySelector('[data-part="row/end/go"]')?.tagName.toLowerCase()).toBe('svg')
  })

  it('ends every exam row with a chevron at the right edge of the row, outside the text column that stacks on a phone, so it reads as a link', async () => {
    const { container } = await renderWithRouter(<ExamHubView {...props()} />)
    const row = await screen.findByRole('link', { name: /TOPIK I kỳ 102/ })
    const chevron = container.querySelector('[data-part="g2/rows/row/go"]')
    expect(chevron?.tagName.toLowerCase()).toBe('svg')
    expect(chevron?.parentElement).toBe(row)
    expect(row.lastElementChild).toBe(chevron)
  })

  it('says where the full list is when the shown exams span several formats and some are left out', async () => {
    await renderWithRouter(<ExamHubView {...props({ tests: { items: [exam], moreFormatId: null, hidden: 5 } })} />)
    expect(await screen.findByText('Các đề thi mới nhất. Đủ danh sách ở từng loại đề phía trên')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Xem thêm/ })).toBeNull()
  })

  it('lists a few exams with the learner trace, and the history (ACT-C-EXAM-HUB-HISTORY)', async () => {
    await renderWithRouter(<ExamHubView {...props()} />)
    expect(await screen.findByRole('link', { name: /TOPIK I kỳ 102.*40 câu, 60 phút.*2 lượt, cao nhất 87/s })).toHaveAttribute('href', '/exams/e1')
    expect(screen.getByRole('link', { name: /Xem thêm/ })).toHaveAttribute('href', '/exams/formats/f1')
    expect(screen.getAllByRole('link', { name: /Lịch sử thi/ })[0]).toHaveAttribute('href', '/exams/history')
  })

  it('shows the loading, error and empty states (ST-C-EXAM-HUB-LOADING, -ERROR, -EMPTY, -OFFLINE)', async () => {
    const onRetry = vi.fn()
    const { container, unmount } = await renderWithRouter(<ExamHubView {...props({ status: 'loading' })} />)
    const statuses = screen.getAllByRole('status', { name: 'Đang tải…' })
    expect(statuses.length).toBeGreaterThan(0)
    expect(statuses[0]).toHaveAttribute('aria-busy', 'true')
    expect(container.querySelectorAll('.bg-surface-raised [data-slot="skeleton"]').length).toBeGreaterThan(0)
    assertScreenContracts(container)
    unmount()
    const second = await renderWithRouter(<ExamHubView {...props({ status: 'error', online: false, onRetry })} />)
    expect(await screen.findByText('Không tải được khu luyện thi')).toBeInTheDocument()
    expect(screen.getByText('Cần có kết nối mạng. Kiểm tra mạng rồi thử lại.')).toBeInTheDocument()
    screen.getByRole('button', { name: 'Thử lại' }).click()
    expect(onRetry).toHaveBeenCalled()
    assertScreenContracts(second.container)
    second.unmount()
    const empty = await renderWithRouter(<ExamHubView {...props({ formats: [] })} />)
    expect(await screen.findByText('Chưa có đề thi nào')).toBeInTheDocument()
    expect(empty.container.querySelector('[data-slot="cover-illustration"][data-key="12"]')).not.toBeNull()
    assertScreenContracts(empty.container)
  })

  it('frames the hub on surface-tint under an Obsidian Sapphire stage with floating native-sm ExamPaper format cards and no scale-75 hacks', async () => {
    const { container } = await renderWithRouter(<ExamHubView {...props()} />)
    await screen.findByRole('link', { name: /TOPIK I\b.*Cấp 1–2/s })
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
    const stage = container.querySelector('[data-part="band"]')!
    expect(stage).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-exam', 'overflow-x-clip')
    const formatsList = container.querySelector('[data-part="band/g2"]')!
    expect(formatsList.parentElement).toHaveClass('-mt-6', 'md:-mt-10')
    expect(stage.contains(formatsList)).toBe(false)
    const sheet = await screen.findByRole('img', { name: 'Tờ đề TOPIK I' })
    expect(sheet).toHaveAttribute('data-size', 'sm')
    expect(container.querySelector('[class*="scale-75"]')).toBeNull()
  })

  it('elevates running attempts under one heading that says they are in progress, without repeating it as a badge on each card, with progress bar and a single primary CTA, plus equal-height exam group Bento cards and MiniTrophy history', async () => {
    const secondOpen = { attemptId: 'a2', title: 'TOPIK II kỳ 96', mode: 'practice' as const, skill: 'listening' as const, answered: 10, total: 50, minutesLeft: null }
    const { container } = await renderWithRouter(
      <ExamHubView
        {...props({
          open: [props().open[0]!, secondOpen],
          practices: { items: [{ ...exam, examId: 'e2', title: 'Đề luyện đọc 01' }], moreFormatId: null, hidden: 0 },
        })}
      />,
    )
    const firstResume = await screen.findByRole('link', { name: 'Làm tiếp TOPIK I kỳ 101' })
    const secondResume = screen.getByRole('link', { name: 'Làm tiếp TOPIK II kỳ 96' })
    expect(firstResume).toHaveClass('bg-primary')
    expect(secondResume).not.toHaveClass('bg-primary')
    const openItem = firstResume.closest('li')!
    expect(openItem).toHaveClass('bg-surface-raised', 'shadow-card-rest')
    expect(openItem).not.toHaveClass('hover:shadow-card-hover')
    expect(screen.getAllByText('Đang làm dở')).toEqual([screen.getByRole('heading', { name: 'Đang làm dở' })])
    expect(screen.getByRole('progressbar', { name: 'Làm bài thi cả đề, đã trả lời 23 trên 70' })).toHaveAttribute('aria-valuenow', '33')

    const groupGrid = container.querySelector('[data-part="g2"]')!
    const groupCards = [...groupGrid.querySelectorAll(':scope > section')]
    expect(groupCards).toHaveLength(2)
    for (const card of groupCards) {
      expect(card).toHaveClass('h-full', 'rounded-4xl', 'bg-surface-raised', 'shadow-card-rest')
    }
    const historyLink = screen.getByRole('link', { name: /Lịch sử thi/ })
    expect(historyLink.querySelector('[data-slot="mini-trophy"]')).not.toBeNull()
    assertScreenContracts(container)
  })

  it('renders native 1:1 ExamPaper size="xs" for mobile and size="sm" for desktop without ObjectCompact zoom', async () => {
    const { container } = await renderWithRouter(<ExamHubView {...props()} />)
    await screen.findByRole('link', { name: /TOPIK I\b.*Cấp 1–2/s })
    const xsSheet = container.querySelector('[data-slot="exam-paper"][data-size="xs"]')
    const smSheet = container.querySelector('[data-slot="exam-paper"][data-size="sm"]')
    expect(xsSheet).not.toBeNull()
    expect(xsSheet?.parentElement).toHaveClass('md:hidden')
    expect(smSheet).not.toBeNull()
    expect(smSheet?.parentElement).toHaveClass('max-md:hidden')
    expect(container.querySelector('[data-slot="object-compact"]')).toBeNull()
    assertScreenContracts(container)
  })
})
