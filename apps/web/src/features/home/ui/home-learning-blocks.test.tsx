import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { ContinueReadingEbook } from '@/features/ebooks'
import type { ContinueReadingStory } from '@/features/stories'
import { renderWithRouter } from '../../../../tests/router'

import type { HomeStudyingDeck } from '../domain/home-blocks'
import type { HomeClassTicket } from '../screens/home-model'
import { HomeClasses, HomeDeckTools, HomeStudying } from './home-learning-blocks'
import { HomeReading } from './home-reading'

const dueDeck: HomeStudyingDeck = {
  id: 'd1',
  name: 'Món ăn Hàn Quốc',
  pair: 'KO → VI',
  termLang: 'ko',
  illustrationKey: null,
  cardCount: 12,
  progressPercent: 70,
  learnedPercent: 33,
  inProgressPercent: 58,
  dueCount: 6,
  newCount: 2,
}

const freshDeck: HomeStudyingDeck = {
  id: 'd2',
  name: 'Chào hỏi cơ bản',
  pair: 'KO → VI',
  termLang: 'ko',
  illustrationKey: null,
  cardCount: 20,
  progressPercent: 45,
  learnedPercent: 25,
  inProgressPercent: 40,
  dueCount: 0,
  newCount: 8,
}

const storyInProgress: ContinueReadingStory = {
  storyId: 's1',
  title: 'Tấm vé đi Gangneung',
  illustrationKey: null,
  titleLang: 'vi',
  level: 'Sơ cấp 2',
  chapterId: 'ch3',
  chapterNumber: 3,
  chapterCount: 12,
  percent: 25,
  isFinished: false,
}

const storyFinished: ContinueReadingStory = {
  storyId: 's2',
  title: 'Một ngày ở Busan',
  illustrationKey: null,
  titleLang: 'vi',
  level: 'Sơ cấp 1',
  chapterId: 'ch8',
  chapterNumber: 8,
  chapterCount: 8,
  percent: 100,
  isFinished: true,
}

const ebookInProgress: ContinueReadingEbook = {
  ebookId: 'eb1',
  title: 'Tiếng Hàn tổng hợp · Sơ cấp 1',
  seriesTitle: 'Tiếng Hàn tổng hợp',
  level: 'Sơ cấp 1',
  coverMediaId: null,
  chapterId: 'ch1',
  chapterNumber: 1,
  chapterTitle: 'Bài 1: Giới thiệu',
  chapterCount: 15,
  completionPct: 40,
}

const classTicket: HomeClassTicket = {
  id: 'c1',
  name: 'Lớp Sơ cấp 2A',
  teacher: 'Cô Lan',
  mark: '2A',
  assignment: { title: 'Đề luyện tập 05', dueAt: null },
}

describe('HomeStudying', () => {
  it('omits the dashed add slot, lays out a 3-column bento tile grid, and keeps import/create actions in the section header', async () => {
    const { container } = await renderWithRouter(
      <HomeStudying
        part="sec"
        decks={[dueDeck, freshDeck]}
        tools={<HomeDeckTools part="sec/sh/cl" withCreate />}
      />,
    )
    expect(container.querySelector('[data-part="sec/g5/add"]')).toBeNull()
    const list = container.querySelector('[data-part="sec/g5"]')!
    expect(list).toHaveClass('grid', 'grid-cols-1', 'gap-2', 'sm:grid-cols-2', 'md:gap-4', 'lg:grid-cols-3')
    const head = container.querySelector<HTMLElement>('[data-part="sec/sh"]')!
    expect(within(head).getByRole('link', { name: 'Nhập thẻ' })).toHaveAttribute('href', '/decks/import')
    expect(within(head).getByRole('link', { name: 'Tạo bộ' })).toHaveAttribute('href', '/decks/new')
    expect(within(head).getByRole('link', { name: 'Nhập thẻ' }).closest('[data-slot="action-group"]')).not.toBeNull()
  })

  it('deduplicates pair chips when all decks share one pair and uses bg-chip when pairs differ', async () => {
    const single = await renderWithRouter(
      <HomeStudying part="sec" decks={[dueDeck, freshDeck]} tools={null} />,
    )
    expect(single.container.querySelectorAll('[data-part$="/cv/pr"]')).toHaveLength(0)
    single.unmount()

    const multi = await renderWithRouter(
      <HomeStudying
        part="sec"
        decks={[dueDeck, { ...freshDeck, pair: 'EN → VI', termLang: 'en' }]}
        tools={null}
      />,
    )
    const chips = [...multi.container.querySelectorAll('[data-part$="/cv/pr"]')]
    expect(chips.map((el) => el.textContent)).toEqual(['KO → VI', 'EN → VI'])
    expect(chips[0]).toHaveClass('bg-chip', 'text-muted-foreground')
  })

  it('draws 64x64 zero-text aurora thumbs, AA due badge once, fresh summary on non-due tiles, 2-layer progress, and hides progressPercent', async () => {
    const { container } = await renderWithRouter(
      <HomeStudying part="sec" decks={[dueDeck, freshDeck]} tools={null} />,
    )
    const section = screen.getByRole('region', { name: 'Bộ thẻ đang học' })
    expect(within(section).getAllByText('6 cần ôn')).toHaveLength(1)
    const duePill = container.querySelector('[data-part="sec/g5/cvw/cv/due"]')!
    expect(duePill).toHaveTextContent('6 cần ôn')
    expect(duePill).toHaveClass('bg-accent', 'text-accent-foreground')
    const name = container.querySelector('[data-part="sec/g5/cvw/cv-t"]')!
    expect(name.parentElement).not.toContainElement(duePill as HTMLElement)
    expect(container.querySelector('[data-part="sec/g5/cvw/cv-s"]')).toHaveTextContent('12 thẻ · Đã thuộc 33%')
    expect(container.querySelector('[data-part="sec/g5/cvw/cv-s"]')).not.toHaveTextContent('cần ôn')
    expect(container.querySelector('[data-part="sec/g5/cvw-2/cv-s"]')).toHaveTextContent('20 thẻ · Đã thuộc 25% · 8 thẻ mới')

    const thumbs = container.querySelectorAll('[data-slot="deck-cover-thumb"][data-size="lg"]')
    expect(thumbs).toHaveLength(2)
    expect(container.querySelectorAll('[data-slot="deck-cover-thumb"] [data-slot="aurora-artwork"]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-slot="progress-secondary"]')).toHaveLength(2)
    expect(within(section).queryByText(/Tiến độ|70|45/)).toBeNull()
  })

  it('renders a desktop quick-action sibling link at bottom-right for due/new decks, omits it when both are zero, and nests zero anchors', async () => {
    const idleDeck: HomeStudyingDeck = { ...freshDeck, id: 'd3', name: 'Đã thuộc hết', dueCount: 0, newCount: 0 }
    const { container } = await renderWithRouter(
      <HomeStudying part="sec" decks={[dueDeck, freshDeck, idleDeck]} tools={null} />,
    )
    const reviewQuick = screen.getByRole('link', { name: 'Ôn ngay — Món ăn Hàn Quốc' })
    expect(reviewQuick).toHaveAttribute('href', '/decks/d1/review')
    expect(reviewQuick).toHaveClass('hidden', 'md:inline-flex', 'right-3.5', 'bottom-3.5', 'opacity-0')
    expect(container.querySelector('[data-part="sec/g5/cvw/cv-s"]')?.parentElement).toHaveClass('md:group-hover/deck:pr-32', 'md:group-focus-within/deck:pr-32')

    const learnQuick = screen.getByRole('link', { name: 'Học ngay — Chào hỏi cơ bản' })
    expect(learnQuick).toHaveAttribute('href', '/decks/d2/learn')
    expect(learnQuick).toHaveClass('hidden', 'md:inline-flex', 'opacity-0')

    expect(container.querySelectorAll('[data-part$="/act"]')).toHaveLength(2)
    expect(container.querySelector('[data-part="sec/g5/cvw-3/act"]')).toBeNull()
    expect(container.querySelector('a a')).toBeNull()
    expect(container.querySelector('[class*="z-"]')).toBeNull()
  })

  it('frames the empty state inside a bento card with curated and create actions inside an ActionGroup', async () => {
    const { container } = await renderWithRouter(<HomeStudying part="sec" decks={[]} tools={null} />)
    const emptyCard = container.querySelector('[data-part="sec/empty"]')
    expect(emptyCard).toHaveClass('rounded-3xl', 'border', 'bg-surface-raised', 'shadow-card-rest')
    const curated = screen.getByRole('link', { name: 'Thêm bộ mẫu' })
    const create = screen.getByRole('link', { name: 'Tạo bộ thẻ' })
    expect(curated).toHaveAttribute('href', '/curated')
    expect(create).toHaveAttribute('href', '/decks/new')
    expect(curated.closest('[data-slot="action-group"]')).toBe(create.closest('[data-slot="action-group"]'))
  })
})

describe('HomeReading', () => {
  it('renders a horizontal book shelf for 1–2 stories with covers, captions, progress, and an explore slot', async () => {
    const { container } = await renderWithRouter(
      <HomeReading part="sec-3/blk" head="sh" stories={[storyInProgress, storyFinished]} />,
    )
    const section = container.querySelector('section')!
    expect(section).toHaveClass('h-full')
    const list = container.querySelector('ul')!
    expect(list).not.toHaveClass('lg:grid')
    expect(list).toHaveClass('flex', 'overflow-x-auto')

    const firstLink = screen.getByRole('link', { name: /Tấm vé đi Gangneung.*25%/ })
    expect(firstLink).toHaveAttribute('href', '/stories/s1/chapters/ch3')
    expect(firstLink.querySelector('[data-slot="story-book"]')).not.toBeNull()
    expect(within(firstLink).getByRole('progressbar', { name: 'Chương 3 trên 12' })).toHaveAttribute('data-tone', 'story')

    const secondLink = screen.getByRole('link', { name: /Một ngày ở Busan.*100%/ })
    expect(secondLink).toHaveAttribute('href', '/stories/s2/chapters/ch8')
    expect(container.querySelectorAll('[data-slot="story-book-caption"]')).toHaveLength(2)
  })

  it('lets 3+ story covers sit directly on the canvas without an outer box and without lg:grid', async () => {
    const third: ContinueReadingStory = { ...storyInProgress, storyId: 's3', title: 'Đêm ở Jeju', chapterId: 'ch1', chapterNumber: 1 }
    const { container } = await renderWithRouter(
      <HomeReading part="sec-3/blk" head="sh" stories={[storyInProgress, storyFinished, third]} />,
    )
    const list = container.querySelector('ul')!
    expect(list).not.toHaveClass('lg:grid')
    expect(list).not.toHaveClass('md:bg-surface-raised')
    expect(container.querySelectorAll('[data-slot="story-book-caption"]')).toHaveLength(3)
  })

  it('renders the uploaded cover image on StoryBook when provided', async () => {
    const { container } = await renderWithRouter(
      <HomeReading part="sec-3/blk" head="sh" stories={[{ ...storyInProgress, coverAssetId: 'a1', image: 'https://cdn.example/cover.webp' }]} />,
    )
    const img = container.querySelector('[data-slot="story-book"] img')
    expect(img).not.toBeNull()
    expect(img).toHaveAttribute('src', 'https://cdn.example/cover.webp')
  })

  it('renders ebook continue cards linking to /ebooks/$ebookId/chapters/$chapterId with story-toned progress and firstChapterId when finished', async () => {
    await renderWithRouter(
      <HomeReading
        part="sec-3/blk"
        head="sh"
        stories={[]}
        ebooks={[
          { ...ebookInProgress, readAt: '2026-12-16T10:00:00.000Z' },
          {
            ...ebookInProgress,
            ebookId: 'eb2',
            title: 'Tiếng Hàn tổng hợp · Sơ cấp 2',
            chapterId: 'ch15',
            firstChapterId: 'ch1',
            chapterNumber: 15,
            completionPct: 100,
            isFinished: true,
            readAt: '2026-12-15T10:00:00.000Z',
          },
        ]}
      />,
    )
    expect(screen.getByRole('link', { name: 'Sách' })).toHaveAttribute('href', '/ebooks')
    const ebookLink = screen.getByRole('link', { name: /Tiếng Hàn tổng hợp · Sơ cấp 1.*40%/ })
    expect(ebookLink).toHaveAttribute('href', '/ebooks/eb1/chapters/ch1')
    expect(within(ebookLink).getByRole('progressbar', { name: 'Bài 1 trên 15' })).toHaveAttribute('data-tone', 'story')
    const finishedLink = screen.getByRole('link', { name: /Tiếng Hàn tổng hợp · Sơ cấp 2.*100%/ })
    expect(finishedLink).toHaveAttribute('href', '/ebooks/eb2/chapters/ch1')
  })

  it('orders mixed stories and ebooks by most recently read first (ST-C-HOME-READING)', async () => {
    const { container } = await renderWithRouter(
      <HomeReading
        part="sec-3/blk"
        head="sh"
        stories={[{ ...storyInProgress, readAt: '2026-12-16T12:00:00.000Z' }]}
        ebooks={[{ ...ebookInProgress, readAt: '2026-12-15T12:00:00.000Z' }]}
      />,
    )
    expect(screen.getByRole('link', { name: 'Truyện' })).toHaveAttribute('href', '/stories')
    expect(screen.getByRole('link', { name: 'Sách' })).toHaveAttribute('href', '/ebooks')
    const itemLinks = [...container.querySelectorAll('ul a')].map((el) => el.getAttribute('href'))
    expect(itemLinks).toEqual(['/stories/s1/chapters/ch3', '/ebooks/eb1/chapters/ch1'])
  })
})

describe('HomeClasses', () => {
  it('renders the ghosted class ticket join slot with dashed border, full height, MiniKey stub divider, and /study?join=true link', async () => {
    const { container } = await renderWithRouter(<HomeClasses part="sec-2" classes={[classTicket]} />)
    expect(container.querySelector('section')).toHaveClass('h-full')
    expect(container.querySelector('ul')).toHaveClass('flex-1')
    const join = screen.getByRole('link', { name: /Vào lớp bằng mã/ })
    expect(join).toHaveAttribute('href', '/study?join=true')
    expect(join).toHaveClass('border-dashed', 'h-full', 'bg-surface-raised/85', 'shadow-card-rest')
    expect(join.querySelector('[data-slot="mini-key"]')).not.toBeNull()
    const stub = container.querySelector('[data-part="sec-2/g2/join/stub"]')
    expect(stub).toHaveClass('border-r', 'border-dashed')
  })
})
