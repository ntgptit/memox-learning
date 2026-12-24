import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { HomeNext } from '../domain/home-plan'
import { HomeView } from './home-view'
import type { HomeSlide, HomeViewData } from './home-view-types'

const exam: HomeSlide = {
  next: { kind: 'exam', attempt: { attemptId: 't1', examTitle: 'TOPIK I kỳ 102', mode: 'mock', skill: 'reading', answeredCount: 23, questionCount: 70 } },
  link: { to: '/exams/attempts/$attemptId', params: { attemptId: 't1' } },
  what: 'home.next.exam.what',
}
const review: HomeSlide = { next: { kind: 'review', count: 14, deckCount: 4, target: { kind: 'today' }, decks: [] }, link: { to: '/study/today' }, what: 'home.next.review.what' }
const start: HomeSlide = { next: { kind: 'start' } as HomeNext, link: { to: '/curated' }, what: 'home.next.start.what' }
const week = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'].map((day, index) => ({ day, studied: index < 5, today: index === 5 }))

const data: HomeViewData = {
  status: 'ready',
  greeting: { kind: 'evening', name: 'Maya' },
  today: { done: 12, total: 40, percent: 30 },
  progress: { learned: { count: 120, learningCount: 0, percent: 42 }, streak: { current: 15, longest: 21, week }, weekLearned: 36, weekDays: [] },
  slides: [exam, review],
  classes: [{ id: 'c1', name: 'Lớp Sơ cấp 2A', teacher: 'Cô Lan', mark: '2A', assignment: { title: 'Đề luyện tập 05', dueAt: null } }],
  studying: [{ id: 'd1', name: 'Món ăn Hàn Quốc', pair: 'KO → VI', termLang: 'ko', illustrationKey: null, cardCount: 12, progressPercent: 70, learnedPercent: 33, inProgressPercent: 50, dueCount: 6, newCount: 0 }],
  coverTerms: new Map([['d1', ['김치찌개']]]),
  reading: [{ storyId: 's1', title: 'Tấm vé đi Gangneung', illustrationKey: null, titleLang: 'vi', level: 'Sơ cấp 2', chapterId: 'ch3', chapterNumber: 3, chapterCount: 12, percent: 25, isFinished: false }],
  exam: [
    { kind: 'running', attemptId: 't1', title: 'TOPIK I kỳ 102', progress: { answered: 23, total: 70, percent: (100 * 23) / 70 } },
    { kind: 'fresh', examId: 'e2', title: 'TOPIK II kỳ 96' },
    { kind: 'history', submitted: 3 },
  ],
  curated: { status: 'ready', decks: [{ id: 'k1', name: '공항에서', nameLang: 'ko', detail: 'Ở sân bay', cardCount: 40 }] },
  onCuratedNear: () => {},
}

const draw = (over: Partial<HomeViewData> = {}) => renderWithRouter(<HomeView data={{ ...data, ...over }} />)

describe('HomeView', () => {
  it.each(['loading', 'ready', 'error'] as const)('publishes the %s state to the launch screen', async (status) => {
    const { container } = await draw({ status })
    expect(container.querySelector('[data-launch-state]')).toHaveAttribute('data-launch-state', status)
  })

  it('shows one skeleton while the reads settle (ST-C-HOME-LOADING)', async () => {
    await draw({ status: 'loading' })
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải')
    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('draws the skeleton on the same dark stage as the hero, so the page does not flash light to dark when the reads settle', async () => {
    const waiting = await draw({ status: 'loading' })
    const stage = waiting.container.querySelector('.bg-stage')
    expect(stage, 'the skeleton stage').not.toBeNull()
    const drawn = stage!.className
    waiting.unmount()
    const loaded = await draw()
    expect(drawn).toBe(loaded.container.querySelector('[data-part="band"]')?.className)
  })

  it.each([
    ['morning', 'Chào buổi sáng,'],
    ['afternoon', 'Chào buổi chiều,'],
    ['evening', 'Chào buổi tối,'],
    ['night', 'Khuya rồi,'],
  ] as const)('greets the %s with its own small picture beside the words', async (kind, words) => {
    const { container } = await draw({ greeting: { kind, name: 'Maya' } })
    const greeting = container.querySelector('[data-part="band/toprow/greet"]')!
    expect(greeting).toHaveTextContent(`${words} Maya`)
    const picture = greeting.querySelector('svg[data-slot="daypart-icon"]')
    expect(picture).toHaveAttribute('data-daypart', kind)
    expect(picture).toHaveAttribute('aria-hidden', 'true')
  })

  it('clips the dark stage sideways, so the waiting hero slides shifted right for their slide-in never widen the page on a phone (2026-12-12)', async () => {
    const { container } = await draw()
    expect(container.querySelector('[data-part="band"]')).toHaveClass('overflow-x-clip')
  })

  it('sets the dark stage in the column of the sections below, so its edges line up with theirs', async () => {
    const { container } = await draw()
    const band = container.querySelector('[data-part="band"]')!
    const maxWidth = (element: Element | null | undefined) => [...(element?.classList ?? [])].filter((name) => name.includes('max-w-'))
    const sections = container.querySelector('[data-part="sec"]')?.parentElement
    expect(maxWidth(sections)).toHaveLength(1)
    expect(maxWidth(band.parentElement)).toEqual(maxWidth(sections))
    expect(maxWidth(band)).toEqual([])
  })

  it('puts the decks right under the hero, then the content blocks two across in their order, the class entry among them when there is no class (ST-C-HOME-EXAM-TILES)', async () => {
    const { container } = await draw({ classes: [], reading: [], curated: { status: 'ready', decks: [] } })
    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual(['Bộ thẻ đang học', 'Luyện thi TOPIK', 'Lớp của tôi'])
    const pairs = container.querySelector('[data-part="sec-2"]')!
    expect(pairs).toHaveClass('lg:grid-cols-2')
    expect([...pairs.children].map((cell) => cell.getAttribute('data-block'))).toEqual(['exams', 'classes'])
    expect([...pairs.children].some((cell) => cell.classList.contains('lg:col-span-2'))).toBe(false)
  })

  it('keeps real class tickets as their own row under the decks, not among the content blocks', async () => {
    const { container } = await draw()
    expect(container.querySelector('[data-part="sec-2"]')).toHaveAccessibleName('Lớp của tôi')
    expect(container.querySelector('[data-part="sec-3"] [aria-labelledby="home-classes"]')).toBeNull()
  })

  it('lets a lone last block take the whole row, a block of rows as one raised strip of its rows, so no cell stays empty (DESIGN rule 6)', async () => {
    const { container, unmount } = await draw()
    const pairs = container.querySelector('[data-part="sec-3"]')!
    expect([...pairs.children].map((cell) => cell.getAttribute('data-block'))).toEqual(['stories', 'exams', 'curated'])
    const lone = pairs.lastElementChild!
    expect(lone).toHaveClass('lg:col-span-2')
    expect(lone.querySelector('ul')).toHaveClass('lg:grid', 'lg:grid-cols-2', 'lg:bg-surface-raised')
    expect(pairs.children[1]!.querySelector('ul')).not.toHaveClass('lg:grid')
    unmount()
    const reading = await draw({ exam: null, curated: { status: 'ready', decks: [] } })
    const single = reading.container.querySelector('[data-part="sec-3"]')!
    expect(single.children).toHaveLength(1)
    expect(single.firstElementChild).toHaveClass('lg:col-span-2')
    expect(single.querySelector('ul')).not.toHaveClass('lg:grid')
  })

  it('draws no content grid when no content block has anything to show', async () => {
    const { container } = await draw({ reading: [], exam: null, curated: { status: 'ready', decks: [] } })
    expect(container.querySelector('[data-part="sec-3"]')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Bộ thẻ đang học', 'Lớp của tôi'])
  })

  it('shows the read error with a retry and no partial content (ST-C-HOME-ERROR)', async () => {
    const { container } = await draw({ status: 'error' })
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'rounded-4xl')
    expect(screen.getByRole('alert')).toHaveTextContent('Không đọc được dữ liệu học')
    expect(band).toContainElement(screen.getByRole('button', { name: 'Thử lại' }))
    expect(screen.getAllByRole('heading')).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Không đọc được dữ liệu học')
  })

  it('greets and shows today in the top-row chip below 1280 and in the one tilted glass card of the hero from 1280, outside the slides (ACT-C-HOME-ALL, ST-C-HOME-PROGRESS-*)', async () => {
    const { container } = await draw()
    expect(container.querySelector('[data-part="band/toprow/greet"]')).toHaveTextContent('Chào buổi tối, Maya')
    const chip = screen.getByRole('link', { name: /^Hôm nay 12 trên 40 thẻ$/ })
    expect(chip).toHaveAttribute('href', '/study/today')
    expect(chip).toHaveClass('xl:hidden')
    const goal = screen.getByRole('link', { name: /Mục tiêu hôm nay/ })
    expect(goal).toHaveAttribute('href', '/study/today')
    expect(goal).toHaveTextContent(/12 trên 40 thẻ/)
    expect(goal).toHaveTextContent(/Còn 28 thẻ đến hạn/)
    expect(goal.parentElement).toHaveClass('hidden', 'xl:block')
    expect(container.querySelector('[data-part="band"]')).toContainElement(goal)
    expect(screen.getByRole('region', { name: 'Việc cần làm' })).not.toContainElement(goal)
    expect(container.querySelectorAll('.shadow-glass')).toHaveLength(1)
    expect(goal).toHaveClass('rotate-3', 'backdrop-blur-md')
  })

  it('lays the Tiến độ tray of three cells under the hero on phones and over its foot from md up: the learnt cards, the streak with this week, the cards learnt in 7 days (ST-C-HOME-ACTIVITY, ST-C-HOME-STREAK, ACT-C-HOME-STATS, ACT-C-HOME-STREAK)', async () => {
    const { container } = await draw()
    const tray = screen.getByRole('list', { name: 'Tiến độ' })
    expect(tray.parentElement?.previousElementSibling).toBe(container.querySelector('[data-part="band"]'))
    expect(tray.parentElement).toHaveClass('mt-3', 'md:-mt-8')
    expect(tray.parentElement).not.toHaveClass('-mt-5')
    const [learned, streak, gain] = within(tray).getAllByRole('link')
    expect(learned).toHaveAttribute('href', '/stats')
    expect(learned).toHaveTextContent(/120 thẻ/)
    expect(learned).toHaveTextContent(/đã thuộc, 42\s?%/)
    expect(streak).toHaveAttribute('href', '/stats/streak')
    expect(streak).toHaveTextContent(/15 ngày liên tiếp/)
    expect(streak).toHaveTextContent(/Kỷ lục 21/)
    expect(streak!.querySelectorAll('[data-slot="streak-day"]')).toHaveLength(5)
    expect(gain).toHaveAttribute('href', '/stats')
    expect(gain).toHaveTextContent(/\+36 thẻ/)
    expect(gain).toHaveTextContent(/thuộc thêm, 7 ngày qua/)
    expect(screen.queryByRole('heading', { name: 'Hoạt động' })).toBeNull()
  })

  it('leaves the chip, the glass card and the tray out while their figures are read', async () => {
    await draw({ today: null, progress: null })
    expect(screen.queryByRole('link', { name: /Hôm nay/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /Mục tiêu hôm nay/ })).toBeNull()
    expect(screen.queryByRole('list', { name: 'Tiến độ' })).toBeNull()
  })

  it('shows the first slide with its one action and moves by the buttons and the keys (ST-C-HOME-NEXT-MULTI, ACT-C-HOME-NEXT)', async () => {
    await draw()
    const carousel = screen.getByRole('region', { name: 'Việc cần làm' })
    expect(within(carousel).getByRole('heading', { level: 1, name: 'Làm tiếp TOPIK I kỳ 102' })).toBeInTheDocument()
    expect(within(carousel).getByText('23 trên 70 câu, phần Đọc')).toBeInTheDocument()
    expect(within(carousel).getByRole('link', { name: 'Làm tiếp' })).toHaveAttribute('href', '/exams/attempts/t1')
    expect(within(carousel).getByText('Việc 1 trên 2, đề đang làm dở')).toBeInTheDocument()
    expect(within(carousel).getByRole('button', { name: 'Việc trước' })).toBeDisabled()
    fireEvent.click(within(carousel).getByRole('button', { name: 'Việc sau: thẻ đến hạn' }))
    expect(within(carousel).getByRole('heading', { level: 1, name: 'Ôn tập 14 thẻ trong 4 bộ' })).toBeInTheDocument()
    expect(within(carousel).getByRole('link', { name: 'Ôn tập ngay' })).toHaveAttribute('href', '/study/today')
    expect(within(carousel).getAllByRole('button', { name: 'Việc sau' }).every((button) => button.hasAttribute('disabled'))).toBe(true)
    fireEvent.keyDown(within(carousel).getByRole('link', { name: 'Ôn tập ngay' }), { key: 'ArrowLeft' })
    expect(within(carousel).getByRole('heading', { level: 1, name: 'Làm tiếp TOPIK I kỳ 102' })).toBeInTheDocument()
  })

  it.each([
    ['review', 'Bộ nhiều thẻ đến hạn nhất', 'thẻ đến hạn'],
    ['learn', 'Bộ nhiều thẻ mới nhất', 'thẻ mới'],
  ] as const)('lists up to 3 decks on the %s slide, each with its name, a bar against the largest and its count (ST-C-HOME-NEXT-REVIEW, ST-C-HOME-NEXT-LEARN)', async (kind, listName, unit) => {
    const decks = [
      { id: 'd1', name: 'Món ăn Hàn Quốc', count: 6 },
      { id: 'd2', name: 'Business English – Negotiation & Meetings vocabulary', count: 4 },
      { id: 'd3', name: 'Japanese N3', count: 2 },
    ]
    const slide: HomeSlide = { next: { kind, count: 11, deckCount: 5, target: { kind: 'today' }, decks }, link: { to: '/study/today' }, what: `home.next.${kind}.what` }
    await draw({ slides: [slide] })
    const rows = within(screen.getByRole('list', { name: listName })).getAllByRole('listitem')
    const spoken = (row: HTMLElement) => [...row.querySelectorAll(':scope > span:not([aria-hidden="true"])')].map((part) => part.textContent).join(', ')
    const shown = (row: HTMLElement) => [...row.querySelectorAll(':scope > span')].filter((part) => !part.classList.contains('sr-only')).map((part) => part.textContent)
    expect(rows.map(spoken)).toEqual([`Món ăn Hàn Quốc, 6 ${unit}`, `Business English – Negotiation & Meetings vocabulary, 4 ${unit}`, `Japanese N3, 2 ${unit}`])
    expect(rows.map(shown)).toEqual([['Món ăn Hàn Quốc', '6'], ['Business English – Negotiation & Meetings vocabulary', '4'], ['Japanese N3', '2']])
    expect(rows.map((row) => row.querySelector('[data-slot="progress"]')?.getAttribute('aria-valuenow'))).toEqual(['100', '67', '33'])
    expect(rows.every((row) => row.querySelector('[data-slot="progress"]')?.getAttribute('aria-hidden') === 'true')).toBe(true)
    expect(rows[1]!.firstElementChild).toHaveClass('truncate')
  })

  it.each([
    ['review', 'Ôn tập 11 thẻ trong 5 bộ', 'Ôn tập ngay', 'Bạn còn nhớ nghĩa không?'],
    ['learn', 'Học 11 thẻ mới trong 5 bộ', 'Học mới', 'Từ mới tiếp theo'],
  ] as const)('titles the %s slide with the count and the decks, opens it by its one action, and tops the stack with the next card or, without it, the count', async (kind, title, action, cardPrompt) => {
    const next: Extract<HomeNext, { kind: 'review' | 'learn' }> = { kind, count: 11, deckCount: 5, target: { kind: 'today' }, decks: [] }
    const withoutCard: HomeSlide = { next, link: { to: '/study/today' }, what: `home.next.${kind}.what` }
    const shown = await draw({ slides: [withoutCard] })
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: action })).toHaveAttribute('href', '/study/today')
    expect(screen.getAllByText('11').length).toBeGreaterThan(0)
    expect(screen.queryByText(cardPrompt)).toBeNull()
    shown.unmount()
    await draw({ slides: [{ ...withoutCard, next: { ...next, card: { deckName: 'Món ăn Hàn Quốc', text: '국수', transcription: 'guk-su', lang: 'ko' } } }] })
    expect(screen.getAllByText('국수')[0]).toHaveAttribute('lang', 'ko')
    expect(screen.getAllByText('guk-su').length).toBeGreaterThan(0)
    expect(screen.getAllByText(cardPrompt).length).toBeGreaterThan(0)
  })

  it('draws no deck rows on a slide whose decks are not listed', async () => {
    await draw({ slides: [review] })
    expect(screen.queryByRole('list', { name: 'Bộ nhiều thẻ đến hạn nhất' })).toBeNull()
  })

  it('has no controls for a single slide; with no deck the slide opens the curated library beside the clay backpack at every width (ST-C-HOME-NEXT-START)', async () => {
    await draw({ slides: [start] })
    expect(screen.queryByRole('button', { name: 'Việc trước' })).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Thêm bộ thẻ đầu tiên' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem bộ thẻ mẫu' })).toHaveAttribute('href', '/curated')
    const carousel = screen.getByRole('region', { name: 'Việc cần làm' })
    expect(carousel.querySelectorAll('[data-slot="cover-illustration"][data-key="15"]')).toHaveLength(3)
    expect(carousel.querySelector('[data-slot="object-compact"] [data-slot="cover-illustration"]')).not.toBeNull()
  })

  it('draws the class tickets and the dashed join slot as the next cell of their grid (ST-C-HOME-CLASS-TICKETS, ACT-C-HOME-CLASS, ACT-C-HOME-JOIN)', async () => {
    await draw()
    const classes = screen.getByRole('region', { name: 'Lớp của tôi' })
    expect(within(classes).getByRole('link', { name: /Lớp Sơ cấp 2A/ })).toHaveAttribute('href', '/classes/c1')
    expect(within(classes).getByText('Chưa đặt hạn')).toBeInTheDocument()
    const join = within(classes).getByRole('link', { name: /Vào lớp bằng mã/ })
    expect(join).toHaveAttribute('href', '/study?join=true')
    expect(join).toHaveClass('border-dashed', 'h-full')
    const grid = classes.querySelector('[data-part="sec-2/g2"]')!
    expect(grid.lastElementChild).toContainElement(join)
    expect(grid).toHaveClass('lg:grid-cols-2', 'lg:*:last:odd:col-span-2')
    expect(within(classes).getByRole('link', { name: /Lớp học/ })).toHaveAttribute('href', '/classes')
  })

  it('shows nothing of the classes when they cannot be read, only the join row when there is none', async () => {
    const { unmount } = await draw({ classes: null })
    expect(screen.queryByRole('region', { name: 'Lớp của tôi' })).toBeNull()
    unmount()
    await draw({ classes: [] })
    expect(screen.getByRole('link', { name: /Vào lớp bằng mã/ })).toBeInTheDocument()
  })

  it('draws the studying decks, or the two ways to a first deck (ST-C-HOME-STUDYING, ST-C-HOME-STUDYING-EMPTY)', async () => {
    const { unmount } = await draw()
    const studying = screen.getByRole('region', { name: 'Bộ thẻ đang học' })
    expect(within(studying).getByRole('link', { name: 'Bộ thẻ: Món ăn Hàn Quốc' })).toHaveAttribute('href', '/decks/d1')
    expect(within(studying).getByText('6 cần ôn')).toBeInTheDocument()
    expect(within(studying).getByRole('progressbar', { name: 'Đã thuộc 33%' })).toHaveAttribute('aria-valuenow', '33')
    expect(within(studying).queryByText(/Tiến độ|70/)).toBeNull()
    expect(studying.querySelector('[data-slot="deck-cover-thumb"][data-size="lg"] [data-slot="cover-illustration"]')).not.toBeNull()
    expect(studying.querySelector('[class*="snap-"]')).toBeNull()
    unmount()
    const empty = await draw({ studying: [] })
    expect(empty.container.querySelector('[data-slot="cover-illustration"][data-key="13"]')).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Thêm bộ mẫu' })).toHaveAttribute('href', '/curated')
    expect(screen.getByRole('link', { name: 'Tạo bộ thẻ' })).toHaveAttribute('href', '/decks/new')
  })

  it('opens a story or ebook at its active chapter, and leaves Đọc tiếp out without either (ST-C-HOME-READING, ST-C-HOME-READING-NONE)', async () => {
    const { unmount } = await draw()
    expect(screen.getByRole('link', { name: /Tấm vé đi Gangneung/ })).toHaveAttribute('href', '/stories/s1/chapters/ch3')
    unmount()
    const ebookOnly = await draw({
      reading: [],
      readingEbooks: [
        {
          ebookId: 'eb1',
          title: 'Tiếng Hàn tổng hợp · Sơ cấp 1',
          seriesTitle: 'Tiếng Hàn tổng hợp',
          level: 'Sơ cấp 1',
          coverMediaId: null,
          chapterId: 'ch1',
          chapterNumber: 1,
          chapterTitle: 'Bài 1',
          chapterCount: 15,
          completionPct: 40,
        },
      ],
    })
    expect(screen.getByRole('link', { name: /Tiếng Hàn tổng hợp · Sơ cấp 1/ })).toHaveAttribute('href', '/ebooks/eb1/chapters/ch1')
    ebookOnly.unmount()
    await draw({ reading: [], readingEbooks: [] })
    expect(screen.queryByRole('region', { name: 'Truyện đang đọc' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Sách đang đọc' })).toBeNull()
  })

  it('lists the exam rows (ST-C-HOME-EXAM-TILES, ACT-C-HOME-EXAM-*)', async () => {
    await draw()
    const exams = screen.getByRole('region', { name: 'Luyện thi TOPIK' })
    expect(within(exams).getByRole('link', { name: /Đã trả lời 23 trên 70/ })).toHaveAttribute('href', '/exams/attempts/t1')
    expect(within(exams).getByRole('link', { name: /TOPIK II kỳ 96/ })).toHaveAttribute('href', '/exams/e2')
    expect(within(exams).getByRole('link', { name: /3 bài đã nộp/ })).toHaveAttribute('href', '/exams/history')
    expect(within(exams).getByRole('link', { name: /Khu thi/ })).toHaveAttribute('href', '/exams')
  })

  it('says "Cần mạng" on the history row when the count cannot be read, and hides the block when there is no row (ST-C-HOME-EXAM-TILES)', async () => {
    const { unmount } = await draw({ exam: [{ kind: 'history', submitted: null }] })
    const exams = screen.getByRole('region', { name: 'Luyện thi TOPIK' })
    expect(within(exams).getByRole('link', { name: /Cần mạng/ })).toHaveAttribute('href', '/exams/history')
    unmount()
    await draw({ exam: null })
    expect(screen.queryByRole('region', { name: 'Luyện thi TOPIK' })).toBeNull()
  })

  it('shows a practice attempt as the exam sheet with its part, the bar of answered questions and one action, no question number (ST-C-HOME-NEXT-EXAM)', async () => {
    const practice: HomeSlide = { ...exam, next: { kind: 'exam', attempt: { attemptId: 't1', examTitle: 'TOPIK II 제102회 듣기', mode: 'practice', skill: 'listening', answeredCount: 8, questionCount: 50 } } }
    await draw({ slides: [practice] })
    const carousel = screen.getByRole('region', { name: 'Việc cần làm' })
    expect(within(carousel).getByRole('heading', { level: 1, name: 'Làm tiếp TOPIK II 제102회 듣기' })).toBeInTheDocument()
    expect(within(carousel).getByText('Luyện tập, làm tiếp từ câu bạn đang dừng.')).toBeInTheDocument()
    expect(within(carousel).getByText('8 trên 50 câu, phần Nghe')).toBeInTheDocument()
    expect(carousel.querySelector('[data-slot="exam-paper"]')).not.toBeNull()
    expect(within(carousel).getAllByRole('link').map((link) => link.textContent)).toEqual(['Làm tiếp'])
    expect(carousel.textContent).not.toMatch(/\b9\./)
  })

  it('says one attempt\'s progress with the same figure and meaning in the hero and the Luyện thi block (M24 P2)', async () => {
    await draw()
    const hero = screen.getByRole('region', { name: 'Việc cần làm' })
    const exams = screen.getByRole('region', { name: 'Luyện thi TOPIK' })
    expect(within(hero).getByText(/^23 trên 70 câu/)).toBeInTheDocument()
    expect(within(exams).getByText('Đã trả lời 23 trên 70')).toBeInTheDocument()
  })

  it('names the class of an assignment by its own name, without a second "Lớp" (defect 2026-12-11-kind-word-before-free-name)', async () => {
    const assignment: HomeSlide = {
      next: { kind: 'assignment', assignment: { id: 'a1', examId: 'e1', examTitle: 'Đề luyện tập 05', className: 'Lớp Sơ cấp 2A', mode: 'practice', dueAt: null, attemptsLeft: null, classMark: '2A' } },
      link: { to: '/exams/$examId', params: { examId: 'e1' } },
      what: 'home.next.assignment.what',
    }
    await draw({ slides: [assignment] })
    const carousel = screen.getByRole('region', { name: 'Việc cần làm' })
    expect(within(carousel).getByText('Lớp Sơ cấp 2A đang chờ bài của bạn.')).toBeInTheDocument()
    expect(within(carousel).queryByText(/Lớp Lớp/)).toBeNull()
  })

  it('gives every slide its 1:1 compact object beside the title on phone and laptop-sized object from 1280, with no tall object block under the bar (Phase 3)', async () => {
    await draw()
    const carousel = screen.getByRole('region', { name: 'Việc cần làm' })
    expect(carousel.querySelector('[data-slot="exam-paper"][data-size="xs"]')).not.toBeNull()
    expect(carousel.querySelector('[data-slot="study-card"][data-size="compact"]')).not.toBeNull()
    expect(carousel.querySelector('[data-slot="study-card"][data-size="laptop"]')).not.toBeNull()
    const tablet = carousel.querySelector('[data-part="band/hero2/txt/obj"]')!
    expect(tablet).toHaveClass('hidden', 'md:flex', 'xl:hidden')
    expect(tablet.firstElementChild).toHaveClass('zoom-compact-wide', 'lg:zoom-compact-upright')
    expect(tablet.parentElement?.querySelector('[data-slide-anchor="title"]')).not.toBeNull()
    expect(carousel.querySelector('[class*="md:h-94"]')).toBeNull()
    expect(carousel.querySelector('[data-part="band/hero2/obj"]')).toHaveClass('hidden', 'xl:flex')
  })

  it('makes the main action of every slide as wide as the longest label of the slides, keeping its own name', async () => {
    await draw()
    const carousel = screen.getByRole('region', { name: 'Việc cần làm' })
    const action = within(carousel).getByRole('link', { name: 'Làm tiếp' })
    const labels = [...action.querySelectorAll('[data-slot="slide-action-label"]')]
    expect(labels.map((label) => label.textContent)).toEqual(['Làm tiếp', 'Ôn tập ngay'])
    expect(labels.map((label) => label.getAttribute('aria-hidden'))).toEqual([null, 'true'])
    expect(labels[1]).toHaveClass('invisible')
  })

  it('gives the lead the whole width under the title and the object below 768 px, and the main button the rest of the row beside the arrows (defect 2026-12-24-home-stage-cuts-name-and-wraps-arrows-at-360)', async () => {
    await draw()
    const carousel = screen.getByRole('region', { name: 'Việc cần làm' })
    const lead = carousel.querySelector('[data-part="band/hero2/txt/lead"]')!
    expect(lead).toHaveClass('col-span-2', 'md:col-span-1')
    const action = carousel.querySelector('[data-part="band/hero2/cta/cl/btn"]')!
    expect(action).toHaveClass('flex-1', 'md:flex-none')
    expect(action.querySelector('[data-icon="inline-end"]')).toHaveClass('max-md:hidden')
    expect(carousel.querySelector('[data-part="band/hero2/cta/cl/ctl"]')).toHaveClass('shrink-0', 'md:shrink')
  })

  it('shows the position dots at every width, between the previous and next buttons', async () => {
    await draw()
    const carousel = screen.getByRole('region', { name: 'Việc cần làm' })
    const dots = carousel.querySelector('[data-part="band/hero2/cta/cl/ctl/dots"]')
    expect(dots).not.toBeNull()
    expect(dots).not.toHaveClass('hidden')
    expect(dots?.children).toHaveLength(2)
  })

  it('slides the words and the object with 3D depth out one way and the next slide in from the other, the buttons crossfading in place', async () => {
    await draw()
    const carousel = screen.getByRole('region', { name: 'Việc cần làm' })
    const first = within(carousel).getByRole('group', { name: 'Việc 1 / 2' })
    const second = carousel.querySelector('[aria-label="Việc 2 / 2"]')!
    expect([first.dataset.at, (second as HTMLElement).dataset.at]).toEqual(['current', 'after'])
    expect(second).toHaveClass('invisible', 'opacity-0')
    fireEvent.click(within(carousel).getByRole('button', { name: 'Việc sau: thẻ đến hạn' }))
    expect([first.dataset.at, (second as HTMLElement).dataset.at]).toEqual(['before', 'current'])
    expect(first).toHaveClass('invisible', 'opacity-0')
    expect(second).not.toHaveClass('invisible')
    expect(first.querySelectorAll('.hero-slide-3d-obj')).toHaveLength(3)
    expect(first.querySelectorAll('.hero-slide-3d-words').length).toBeGreaterThan(0)
    expect(carousel.querySelector('[data-slide-anchor="action"]')?.closest('.hero-slide-3d-words, .hero-slide-3d-obj')).toBeNull()
  })

  it('shows the curated decks, the offline line or a placeholder while read (ST-C-HOME-CURATED, ST-C-HOME-CURATED-OFFLINE)', async () => {
    const { unmount } = await draw()
    expect(screen.getByRole('link', { name: /공항에서/ })).toHaveAttribute('href', '/curated/k1')
    expect(screen.getByText('Ở sân bay, 40 thẻ')).toBeInTheDocument()
    unmount()
    await draw({ curated: { status: 'error' } })
    expect(screen.getByText('Cần mạng để xem các bộ thẻ mẫu.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Thư viện/ })).toHaveAttribute('href', '/curated')
  })

  it('leaves the Bộ thẻ mẫu block out when the library lists nothing (ST-C-HOME-CURATED-EMPTY)', async () => {
    await draw({ curated: { status: 'ready', decks: [] } })
    expect(screen.queryByRole('heading', { name: 'Bộ thẻ mẫu' })).toBeNull()
    expect(screen.queryByText(/xuất bản/)).toBeNull()
    expect(screen.queryByRole('link', { name: /Thư viện/ })).toBeNull()
  })

  it('says the curated decks are being read with a line, not a blank box (ST-C-HOME-CURATED)', async () => {
    await draw({ curated: { status: 'loading' } })
    expect(screen.getByText('Đang tải các bộ thẻ mẫu…')).toBeInTheDocument()
  })

  it('reads the library once the block is near (a jsdom without IntersectionObserver reads at once)', async () => {
    const onCuratedNear = vi.fn()
    await draw({ curated: { status: 'loading' }, onCuratedNear })
    expect(onCuratedNear).toHaveBeenCalled()
  })

  it('leads the exam history and the join row with small objects like the exam sheets, not line icons', async () => {
    await draw({ classes: [] })
    const exams = screen.getByRole('region', { name: 'Luyện thi TOPIK' })
    const history = within(exams).getByRole('link', { name: /3 bài đã nộp/ })
    expect(history.querySelector('[data-slot="mini-trophy"]')).not.toBeNull()
    const join = screen.getByRole('link', { name: /Vào lớp bằng mã/ })
    expect(join.querySelector('[data-slot="mini-key"]')).not.toBeNull()
    expect(document.querySelector('.lucide-trophy, .lucide-key-round')).toBeNull()
  })

  it('places Nhập thẻ and Tạo bộ in the Bộ thẻ đang học header via ActionGroup with no dashed shelf slot (ST-C-HOME-STUDYING, ACT-C-HOME-TOOL-IMPORT, -CREATE)', async () => {
    const { container, unmount } = await draw()
    expect(screen.queryByRole('link', { name: 'Tìm thẻ' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Công cụ' })).toBeNull()
    expect(container.querySelector('[data-part="sec/g5/add"]')).toBeNull()
    const tools = container.querySelector<HTMLElement>('[data-part="sec/sh/cl"]')!
    expect(tools).toHaveAttribute('data-slot', 'action-group')
    expect(within(tools).getByRole('link', { name: 'Nhập thẻ' })).toHaveAttribute('href', '/decks/import')
    expect(within(tools).getByRole('link', { name: 'Tạo bộ' })).toHaveAttribute('href', '/decks/new')
    unmount()
    const empty = await draw({ studying: [] })
    expect(empty.container.querySelector('[data-part="sec/g5/add"]')).toBeNull()
    expect(empty.container.querySelector('[data-part="sec/sh"] a[href="/decks/import"]')).not.toBeNull()
    expect(screen.queryByRole('link', { name: 'Tạo bộ' })).toBeNull()
  })

  it('draws the shared objects: the real card on the review slide, the class code on the ticket, the clay cover illustration on the deck tile', async () => {
    const withCard: HomeSlide = { ...review, next: { kind: 'review', count: 14, deckCount: 4, target: { kind: 'today' }, decks: [], card: { deckName: 'Món ăn Hàn Quốc', text: '국수', transcription: 'guk-su', lang: 'ko' } } }
    const { container } = await draw({ slides: [withCard] })
    expect(screen.getAllByText('국수')[0]).toHaveAttribute('lang', 'ko')
    expect(screen.getAllByText('Bạn còn nhớ nghĩa không?').length).toBeGreaterThan(0)
    expect(container.querySelector('[data-slot="class-ticket"]')).toHaveTextContent('2A')
    expect(container.querySelector('[data-slot="deck-cover-thumb"][data-size="lg"] [data-slot="cover-illustration"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="story-book"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-slot="mini-sheet"]')).toHaveLength(2)
    assertScreenContracts(container)
  })
})
