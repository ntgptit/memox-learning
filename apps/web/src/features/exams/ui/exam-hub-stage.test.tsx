import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ExamHubStage, ExamHubStageSkeleton, type ExamHubStageItem } from './exam-hub-stage'
import type { ExamListItem } from './exam-list-row'
import type { OpenAttemptItem } from './open-attempt-row'

const attempt: OpenAttemptItem = { attemptId: 'a1', title: 'TOPIK I kỳ 102', mode: 'mock', skill: null, answered: 23, total: 70, minutesLeft: 38 }
const exam: ExamListItem = {
  examId: 'e1',
  title: 'TOPIK I kỳ 103',
  sections: [
    { skill: 'listening', questionCount: 30, durationSeconds: 2400, maxScore: 100 },
    { skill: 'reading', questionCount: 40, durationSeconds: 3600, maxScore: 100 },
  ],
  questionCount: 70,
  features: { explanations: true, transcripts: false, vocabularyDeckId: null },
  myAttempts: 0,
  myBest: null,
  myOpenAttempts: 0,
}
const resume = (overrides: Partial<OpenAttemptItem> = {}, others = 0): ExamHubStageItem => ({ kind: 'resume', attempt: { ...attempt, ...overrides }, others })
const newest = (overrides: Partial<ExamListItem> = {}): ExamHubStageItem => ({ kind: 'newest', exam: { ...exam, ...overrides } })

describe('ExamHubStage with an attempt in progress (ST-C-EXAM-HUB-IN-PROGRESS, ACT-C-EXAM-HUB-RESUME)', () => {
  it('holds one task: its state, title, scope, time left and the one filled link', async () => {
    const { container } = await renderWithRouter(<ExamHubStage item={resume()} />)
    const block = await screen.findByRole('region', { name: 'TOPIK I kỳ 102' })
    expect(block).toHaveAttribute('data-part', 'band')
    expect(block).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-exam')
    expect(within(block).getByText('Đang làm dở')).toBeInTheDocument()
    expect(within(block).getByText('Làm bài thi cả đề.')).toBeInTheDocument()
    expect(within(block).getByText('Còn 38 phút')).toBeInTheDocument()
    const action = within(block).getByRole('link', { name: 'Làm tiếp TOPIK I kỳ 102' })
    expect(action).toHaveAttribute('href', '/exams/attempts/a1')
    expect(action).toHaveTextContent('Làm tiếp')
    expect(container.querySelectorAll('[data-primary-action]')).toHaveLength(1)
    expect(action).toHaveAttribute('data-primary-action')
    assertScreenContracts(container)
  })

  it('throws the shadow of the page it lies on, not the darker one of its own dark scope', async () => {
    const { unmount } = await renderWithRouter(<ExamHubStage item={resume()} />)
    const block = await screen.findByRole('region', { name: 'TOPIK I kỳ 102' })
    expect(block).not.toHaveClass('shadow-paper-lift')
    expect(block.parentElement).toHaveClass('shadow-paper-lift', 'rounded-4xl')
    expect(block.parentElement).not.toHaveClass('dark')
    unmount()
    renderWithIntl(<ExamHubStageSkeleton />)
    expect(screen.getByRole('status').parentElement).toHaveClass('shadow-paper-lift')
  })

  it('never breaks a Korean word of the title in two', async () => {
    await renderWithRouter(<ExamHubStage item={resume({ title: 'TOPIK II 제102회 듣기' })} />)
    expect(await screen.findByRole('heading', { name: 'TOPIK II 제102회 듣기' })).toHaveClass('break-keep', 'line-clamp-2')
  })

  it('keeps the words beside the big number on one line, under the number when the column is too narrow for both', async () => {
    await renderWithRouter(<ExamHubStage item={resume()} />)
    const unit = await screen.findByText('trên 70 câu')
    expect(unit).toHaveClass('whitespace-nowrap')
    expect(unit.parentElement).toHaveClass('flex-wrap', 'gap-x-2')
  })

  it('says the progress once to a screen reader: the bar has the words, the big number is a picture', async () => {
    await renderWithRouter(<ExamHubStage item={resume()} />)
    expect(await screen.findByRole('progressbar', { name: 'Làm bài thi cả đề, đã trả lời 23 trên 70' })).toHaveAttribute('aria-valuenow', '33')
    expect(screen.getByText('23').closest('[aria-hidden="true"]')).toHaveTextContent('23trên 70 câu')
  })

  it('puts the other attempts behind one link with their number, and shows none when there is no other (ACT-C-EXAM-HUB-SEE-ALL-OPEN)', async () => {
    const { unmount } = await renderWithRouter(<ExamHubStage item={resume({}, 2)} />)
    expect(await screen.findByRole('link', { name: '2 bài dở khác' })).toHaveAttribute('href', '/exams/open')
    unmount()
    await renderWithRouter(<ExamHubStage item={resume()} />)
    await screen.findByRole('link', { name: 'Làm tiếp TOPIK I kỳ 102' })
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })

  it('keeps the link to the other attempts on one line, under the button when the words are too narrow for both', async () => {
    await renderWithRouter(<ExamHubStage item={resume({}, 1)} />)
    const more = await screen.findByRole('link', { name: '1 bài dở khác' })
    expect(more).toHaveClass('whitespace-nowrap', 'rounded-xl')
    expect(more).not.toHaveClass('md:px-3')
    expect(more.parentElement).toHaveClass('md:flex-wrap', 'md:gap-x-6')
  })

  it('keeps its numbers in range when the time is up or more answers are saved than the exam has questions', async () => {
    await renderWithRouter(<ExamHubStage item={resume({ minutesLeft: 0, answered: 80 })} />)
    expect(await screen.findByText('Còn 0 phút')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Làm bài thi cả đề, đã trả lời 70 trên 70' })).toHaveAttribute('aria-valuenow', '100')
  })

  it('names the part and says there is no limit for a practice of one part', async () => {
    const { container } = await renderWithRouter(<ExamHubStage item={resume({ mode: 'practice', skill: 'listening', minutesLeft: null })} />)
    expect(await screen.findByText('Luyện tập phần Nghe.')).toBeInTheDocument()
    expect(screen.getByText('Không giới hạn giờ')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="exam-paper"] [data-slot="badge"]')).toHaveTextContent('Nghe')
  })
})

describe('ExamHubStage with nothing in progress (ST-C-EXAM-HUB-NEWEST, ACT-C-EXAM-HUB-TAKE)', () => {
  it('offers the exam: not taken yet, its size, and a link to its page', async () => {
    const { container } = await renderWithRouter(<ExamHubStage item={newest()} />)
    const block = await screen.findByRole('region', { name: 'TOPIK I kỳ 103' })
    expect(within(block).getByText('Đề mới nhất')).toBeInTheDocument()
    expect(within(block).getByText('Bạn chưa làm đề này.')).toBeInTheDocument()
    expect(within(block).getByText('70 câu, 100 phút')).toHaveClass('sr-only')
    expect(within(block).getByText('70 câu, 100 phút').parentElement).toHaveTextContent(/^Bạn chưa làm đề này\./)
    expect(within(block).getByText('70').closest('[aria-hidden="true"]')).toHaveTextContent('70câu')
    const action = within(block).getByRole('link', { name: 'Làm đề này: TOPIK I kỳ 103' })
    expect(action).toHaveAttribute('href', '/exams/e1')
    expect(action).toHaveTextContent('Làm đề này')
    expect(within(block).queryByRole('progressbar')).toBeNull()
    expect(within(block).getAllByRole('link')).toHaveLength(1)
    assertScreenContracts(container)
  })

  it('shows how often and how well it was taken once every exam of the format is taken', async () => {
    await renderWithRouter(<ExamHubStage item={newest({ myAttempts: 2, myBest: { score: 113, max: 200 } })} />)
    expect(await screen.findByText('2 lượt, cao nhất 113/200.')).toBeInTheDocument()
    expect(screen.queryByText('Bạn chưa làm đề này.')).toBeNull()
  })

  it('names the part on the sheet when the exam has one part only', async () => {
    const { container } = await renderWithRouter(<ExamHubStage item={newest({ sections: [exam.sections[1]!], questionCount: 40 })} />)
    await screen.findByRole('region', { name: 'TOPIK I kỳ 103' })
    expect(container.querySelector('[data-slot="exam-paper"] [data-slot="badge"]')).toHaveTextContent('Đọc')
  })
})

describe('the sheet of ExamHubStage (owner 2026-12-23: whole inside the block, the same space above and below)', () => {
  it.each([
    ['an attempt', resume({}, 1)],
    ['the newest exam', newest()],
  ])('stands in the flow beside the words of %s, never pulled over an edge, and leaves at the largest text size', async (_name, item) => {
    const { container } = await renderWithRouter(<ExamHubStage item={item} />)
    await screen.findByRole('region')
    const paper = container.querySelector('[data-slot="exam-paper"]')!
    expect(paper).toHaveAttribute('data-size', 'stage')
    const cell = paper.parentElement!
    expect(cell).toHaveAttribute('aria-hidden', 'true')
    expect(cell).toHaveClass('self-center', 'md:row-span-2', 'large-type:hidden')
    expect([...cell.classList, ...paper.classList].filter((name) => /(?:^|:)(?:-|absolute|fixed)/.test(name) || /(?:^|:)m[trbl]?-/.test(name))).toEqual([])
  })

  it('keeps the button under the words when no sheet stands beside them: at the largest text size and while the page loads', async () => {
    const { unmount } = await renderWithRouter(<ExamHubStage item={resume()} />)
    const foot = (await screen.findByRole('region')).lastElementChild
    expect(foot).toContainElement(screen.getByRole('link'))
    expect(foot).toHaveClass('row-start-2')
    unmount()
    renderWithIntl(<ExamHubStageSkeleton />)
    expect(screen.getByRole('status').lastElementChild).toHaveClass('row-start-2')
  })

  it('keeps a long title to two lines, so the action stays in the first view', async () => {
    await renderWithRouter(<ExamHubStage item={resume({ title: 'TOPIK II 제102회 듣기, đề ôn tập cuối khoá lớp 2A buổi tối thứ ba' })} />)
    expect(await screen.findByRole('heading', { level: 2 })).toHaveClass('line-clamp-2')
  })
})

describe('ExamHubStageSkeleton (ST-C-EXAM-HUB-LOADING)', () => {
  it('waits inside the same dark block, announced as loading, with nothing to press', () => {
    const { container } = renderWithIntl(<ExamHubStageSkeleton />)
    const block = screen.getByRole('status', { name: 'Đang tải…' })
    expect(block).toHaveAttribute('aria-busy', 'true')
    expect(block).toHaveAttribute('data-part', 'band')
    expect(block).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-exam', 'md:min-h-100')
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThanOrEqual(5)
    expect(screen.queryByRole('link')).toBeNull()
  })
})
