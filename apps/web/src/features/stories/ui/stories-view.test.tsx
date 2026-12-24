import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { NO_FILTER } from '../domain/story-catalogue'
import type { StoriesModel, StoryShelfItem } from '../screens/stories-model'

import { StoriesView, type StoriesViewProps } from './stories-view'

function item(id: string, overrides: Partial<StoryShelfItem> = {}): StoryShelfItem {
  return { id, title: `이야기 ${id}`, titleLang: 'ko', level: 'Sơ cấp 1', image: undefined, illustrationKey: null, chapterCount: 12, reading: null, ...overrides }
}

const reading = { chapterId: 'c3', chapterNumber: 3, chapterCount: 12, percent: 35, isFinished: false }

function model(overrides: Partial<StoriesModel> = {}): StoriesModel {
  return {
    stage: { kind: 'continue', story: { ...item('a'), reading } },
    library: [item('a', { reading }), item('b'), item('c'), item('d')],
    discover: [item('a'), item('b'), item('c'), item('d'), item('e')],
    catalogueCount: 5,
    filter: NO_FILTER,
    sheetFilterCount: 0,
    levels: [
      { id: 'l1', kind: 'level', name: 'Sơ cấp 1' },
      { id: 'l2', kind: 'level', name: 'Sơ cấp 2' },
    ],
    tags: [],
    languages: [],
    ...overrides,
  }
}

function props(overrides: Partial<StoriesViewProps> = {}): StoriesViewProps {
  return { status: 'ready', model: model(), tab: 'all', onFilterChange: vi.fn(), onClear: vi.fn(), onRetry: vi.fn(), ...overrides }
}

const matchMedia = window.matchMedia

function onDesktop() {
  window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
}

function follows(first: Element | null, second: Element | null): boolean {
  if (first === null || second === null) return false
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
}

describe('StoriesView (S31, SCR-C-STORIES)', () => {
  afterEach(() => {
    window.matchMedia = matchMedia
  })

  it('shows a skeleton of the dark block while reading (ST-C-STORIES-LOADING)', async () => {
    const { container } = await renderWithRouter(<StoriesView {...props({ status: 'loading', model: null })} />)
    const busy = screen.getByRole('status')
    expect(busy).toHaveAttribute('aria-busy', 'true')
    expect(busy).toHaveAttribute('data-part', 'band')
    expect(container.querySelector('[data-launch-state]')).toHaveAttribute('data-launch-state', 'loading')
    assertScreenContracts(container)
  })

  it('says the read failed and tries again from the dark block, the switch under it (ST-C-STORIES-ERROR)', async () => {
    const onRetry = vi.fn()
    const { container } = await renderWithRouter(<StoriesView {...props({ status: 'error', model: null, onRetry })} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('bg-stage', 'bg-stage-story')
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa mở được truyện')
    expect(band).toContainElement(screen.getByRole('button', { name: 'Thử lại' }))
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('says there is no story yet in the dark block, with a way to keep studying (ST-C-STORIES-EMPTY)', async () => {
    const { container } = await renderWithRouter(<StoriesView {...props({ model: model({ catalogueCount: 0, stage: null, library: [], discover: [] }) })} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('bg-stage', 'bg-stage-story')
    expect(band).toHaveTextContent('Chưa có truyện nào')
    expect(band!.querySelector('[data-slot="cover-illustration"][data-key="28"]')).not.toBeNull()
    expect(band).toContainElement(screen.getByRole('link', { name: 'Vào trang Học' }))
    expect(screen.getByRole('link', { name: 'Vào trang Học' })).toHaveAttribute('href', '/study')
    expect(container.querySelector('.shadow-card-rest')).toBeNull()
  })

  it('on a phone opens with the dark block under the top bar, then one row with the switch and the filter, then rows (ST-C-STORIES-LOADED)', async () => {
    const { container } = await renderWithRouter(<StoriesView {...props()} />)
    const page = container.querySelector('[data-launch-state="ready"]')
    expect(page).toHaveClass('bg-background')
    expect(screen.getByRole('heading', { level: 1, name: 'Truyện' })).toHaveClass('sr-only')
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-story')
    const tools = container.querySelector('[data-part="ph"]')
    expect(follows(band, tools)).toBe(true)
    const switcher = within(tools as HTMLElement).getByRole('navigation', { name: 'Chuyển mục Đọc' })
    expect(within(switcher).getByRole('link', { name: 'Truyện' })).toHaveAttribute('aria-current', 'page')
    expect(within(tools as HTMLElement).getByRole('button', { name: 'Lọc truyện' })).toBeInTheDocument()
    const library = screen.getByRole('list', { name: 'Thư viện của tôi' })
    expect(follows(tools, library)).toBe(true)
    expect(within(library).getAllByRole('link')).toHaveLength(3)
    expect(within(library).getAllByRole('link')[0]).toHaveAttribute('href', '/stories/a')
    expect(library.querySelectorAll('[data-slot="story-book"][data-size="s"]')).toHaveLength(3)
    expect(within(library).getByText('Chương 3 trên 12')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Tất cả 4/ })).toHaveAttribute('href', '/stories?tab=library')
    const discover = screen.getByRole('list', { name: 'Khám phá' })
    expect(within(discover).getAllByRole('link')).toHaveLength(5)
    expect(discover.querySelectorAll('[data-slot="story-book"][data-size="s"]')).toHaveLength(5)
    expect(within(discover).getAllByText('12 chương, Sơ cấp 1')).toHaveLength(5)
    expect(container.querySelectorAll('[data-primary-action]')).toHaveLength(1)
    assertScreenContracts(container)
  })

  it('from 768 px has a flat header and covers: one row for the library, a grid to discover (ST-C-STORIES-LOADED)', async () => {
    onDesktop()
    const { container } = await renderWithRouter(<StoriesView {...props({ model: model({ library: 'abcdefghi'.split('').map((id) => item(id)) }) })} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Truyện' })).not.toHaveClass('sr-only')
    expect(container.querySelector('[data-part="ph"]')).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Chuyển mục Đọc' })).not.toBeInTheDocument()
    expect(screen.getByText('Truyện trong thư viện được tải về máy để đọc khi không có mạng')).toBeInTheDocument()
    const library = screen.getByRole('list', { name: 'Thư viện của tôi' })
    expect(library).toHaveClass('grid', 'md:grid-cols-4', 'lg:grid-cols-5', 'xl:grid-cols-7')
    expect(within(library).getAllByRole('link')).toHaveLength(7)
    const shelf = within(library).getAllByRole('listitem')
    expect(shelf[3]).not.toHaveClass('max-lg:hidden')
    expect(shelf[4]).toHaveClass('max-lg:hidden')
    expect(shelf[5]).toHaveClass('max-xl:hidden')
    expect(shelf[6]).toHaveClass('max-xl:hidden')
    expect(library.querySelectorAll('[data-slot="story-book"][data-size="m"]')).toHaveLength(7)
    expect(screen.getByRole('link', { name: /Tất cả 9/ })).toHaveAttribute('href', '/stories?tab=library')
    const discover = screen.getByRole('list', { name: 'Khám phá' })
    expect(discover).toHaveClass('grid', 'md:grid-cols-4', 'lg:grid-cols-5', 'xl:grid-cols-7')
    expect(within(discover).getAllByRole('link')).toHaveLength(5)
    expect(within(discover).getAllByText('12 chương')).toHaveLength(5)
    expect(within(discover).queryByText('12 chương, Sơ cấp 1')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lọc truyện' })).toHaveTextContent('Lọc truyện')
    assertScreenContracts(container)
  })

  it('invites a story when nothing is being read (ST-C-STORIES-START)', async () => {
    await renderWithRouter(<StoriesView {...props({ model: model({ stage: { kind: 'start', story: item('b'), inLibrary: true } }) })} />)
    expect(screen.getByRole('link', { name: 'Xem truyện' })).toHaveAttribute('href', '/stories/b')
  })

  it('keeps the level chips flat on the page and filters by level (ACT-C-STORIES-FILTER)', async () => {
    const onFilterChange = vi.fn()
    const { container } = await renderWithRouter(<StoriesView {...props({ onFilterChange })} />)
    expect(container.querySelector('[data-filter-bar]')).toBeNull()
    expect(container.querySelector('.shadow-card-rest')).toBeNull()
    const levels = screen.getByRole('group', { name: 'Cấp độ' })
    expect(within(levels).getByRole('button', { name: 'Mọi cấp' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(within(levels).getByRole('button', { name: 'Sơ cấp 2' }))
    expect(onFilterChange).toHaveBeenCalledWith({ ...NO_FILTER, levelTagId: 'l2' })
  })

  it('keeps the filter sheet within reach when no level tags exist', async () => {
    onDesktop()
    await renderWithRouter(<StoriesView {...props({ model: model({ levels: [] }) })} />)
    expect(screen.getByRole('button', { name: 'Lọc truyện' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Cấp độ' })).not.toBeInTheDocument()
  })

  it('says how to fill an empty library in one flat line, without a see-all link', async () => {
    const { container } = await renderWithRouter(<StoriesView {...props({ model: model({ stage: null, library: [] }) })} />)
    expect(screen.getByText('Thêm truyện vào thư viện để đọc cả khi không có mạng.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Tất cả/ })).not.toBeInTheDocument()
    expect(container.querySelector('.shadow-card-rest')).toBeNull()
  })

  it('says nothing matches and clears the filters, with the dark block still there (ST-C-STORIES-NO-MATCH, ACT-C-STORIES-CLEAR)', async () => {
    const onClear = vi.fn()
    const { container } = await renderWithRouter(<StoriesView {...props({ onClear, model: model({ discover: [], filter: { ...NO_FILTER, levelTagId: 'l2' } }) })} />)
    expect(screen.getByText('Không có truyện khớp')).toBeInTheDocument()
    expect(container.querySelector('[data-part="band"]')).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ bộ lọc' }))
    expect(onClear).toHaveBeenCalled()
  })

  it('opens the other filters in a sheet and shows how many are on at the corner of the phone button', async () => {
    const onFilterChange = vi.fn()
    await renderWithRouter(<StoriesView {...props({ onFilterChange, model: model({ sheetFilterCount: 1, filter: { ...NO_FILTER, learnableOnly: true } }) })} />)
    const trigger = screen.getByRole('button', { name: 'Lọc truyện, 1 bộ lọc đang bật' })
    expect(trigger).toHaveTextContent('1')
    expect(trigger).not.toHaveTextContent('Lọc truyện')
    await userEvent.click(trigger)
    const learnable = await screen.findByRole('checkbox', { name: 'Chỉ truyện học được' })
    await userEvent.click(learnable)
    expect(onFilterChange).toHaveBeenCalledWith({ ...NO_FILTER, learnableOnly: false })
  })

  it('lists the whole library on its tab as rows on a phone (ACT-C-STORIES-TAB)', async () => {
    const { container } = await renderWithRouter(<StoriesView {...props({ tab: 'library' })} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).not.toHaveClass('bg-stage')
    expect(screen.getByRole('link', { name: 'Truyện' })).toHaveAttribute('href', '/stories')
    expect(screen.getByRole('heading', { level: 1, name: 'Thư viện của tôi' })).toBeInTheDocument()
    expect(screen.getByText('4 trong thư viện')).toBeInTheDocument()
    const library = screen.getByRole('list', { name: 'Thư viện của tôi' })
    expect(within(library).getAllByRole('link')).toHaveLength(4)
    expect(library.querySelectorAll('[data-slot="story-book"][data-size="s"]')).toHaveLength(4)
    assertScreenContracts(container)
  })

  it('lists the whole library on its tab as covers from 768 px (ACT-C-STORIES-TAB)', async () => {
    onDesktop()
    await renderWithRouter(<StoriesView {...props({ tab: 'library' })} />)
    const library = screen.getByRole('list', { name: 'Thư viện của tôi' })
    expect(library).toHaveClass('grid', 'md:grid-cols-4', 'lg:grid-cols-5', 'xl:grid-cols-7')
    expect(library.querySelectorAll('[data-slot="story-book"][data-size="m"]')).toHaveLength(4)
  })

  it('sends an empty library to the catalogue (ST-C-STORIES-LIBRARY-EMPTY)', async () => {
    await renderWithRouter(<StoriesView {...props({ tab: 'library', model: model({ library: [] }) })} />)
    expect(screen.getByText('Thư viện của bạn còn trống')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem danh mục' })).toHaveAttribute('href', '/stories')
  })
})
