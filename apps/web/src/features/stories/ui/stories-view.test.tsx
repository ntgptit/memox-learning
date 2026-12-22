import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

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
    hero: item('a', { reading }),
    library: [item('a', { reading }), item('b')],
    discover: [item('a'), item('b'), item('c')],
    catalogueCount: 3,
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

describe('StoriesView (S31, SCR-C-STORIES)', () => {
  it('shows skeletons while reading (ST-C-STORIES-LOADING)', async () => {
    const { container } = await renderWithRouter(<StoriesView {...props({ status: 'loading', model: null })} />)
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    assertScreenContracts(container)
  })

  it('says the read failed and tries again (ST-C-STORIES-ERROR)', async () => {
    const onRetry = vi.fn()
    await renderWithRouter(<StoriesView {...props({ status: 'error', model: null, onRetry })} />)
    expect(screen.getByText('Chưa mở được truyện')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('says there is no story yet (ST-C-STORIES-EMPTY)', async () => {
    await renderWithRouter(<StoriesView {...props({ model: model({ catalogueCount: 0, hero: null, library: [], discover: [] }) })} />)
    expect(screen.getByText('Chưa có truyện nào')).toBeInTheDocument()
  })

  it('opens with the story to keep reading on the Obsidian stage, then the library and the stories to discover (ST-C-STORIES-LOADED)', async () => {
    const { container } = await renderWithRouter(<StoriesView {...props()} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-story')
    expect(screen.getByText('Đọc tiếp')).toHaveClass('rounded-full', 'bg-card')
    expect(screen.getByRole('heading', { level: 1, name: '이야기 a' })).toHaveAttribute('lang', 'ko')
    const primary = screen.getByRole('link', { name: 'Đọc tiếp chương 3' })
    expect(primary).toHaveAttribute('href', '/stories/a/chapters/c3')
    expect(screen.getByRole('link', { name: 'Trang truyện' })).toHaveAttribute('href', '/stories/a')
    expect(screen.getAllByText('Đã đọc 35% truyện', { normalizer: (text) => text }).length).toBeGreaterThan(0)
    const library = screen.getByRole('list', { name: 'Thư viện của tôi' })
    expect(within(library).getAllByRole('link')).toHaveLength(2)
    expect(within(library).getAllByRole('link')[0]).toHaveAttribute('href', '/stories/a')
    expect(screen.getByRole('link', { name: /Tất cả 2/ })).toHaveAttribute('href', '/stories?tab=library')
    expect(within(screen.getByRole('list', { name: 'Khám phá' })).getAllByRole('link')).toHaveLength(3)
    assertScreenContracts(container)
  })

  it('without a story being read renders a compact Obsidian stage header with catalogue telemetry', async () => {
    const { container } = await renderWithRouter(<StoriesView {...props({ model: model({ hero: null }) })} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-story')
    expect(screen.getByRole('heading', { level: 1, name: 'Truyện' })).toBeInTheDocument()
    expect(screen.getByText('Đọc truyện song ngữ theo cấp độ, tra nghĩa ngay trong câu và lưu từ về bộ thẻ.')).toBeInTheDocument()
    expect(screen.getByText('2 trong thư viện')).toBeInTheDocument()
    expect(screen.getByText('3 truyện')).toBeInTheDocument()
  })

  it('places level chips and the filter sheet trigger inside an elevated Bento filter toolbar (ACT-C-STORIES-FILTER)', async () => {
    const onFilterChange = vi.fn()
    const { container } = await renderWithRouter(<StoriesView {...props({ onFilterChange })} />)
    const toolbar = container.querySelector('[data-filter-bar]')
    expect(toolbar).toHaveClass('bg-surface-raised', 'rounded-3xl', 'shadow-card-rest')
    expect(within(toolbar as HTMLElement).getByRole('button', { name: 'Mọi cấp' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(toolbar as HTMLElement).getByRole('button', { name: 'Lọc truyện' })).toBeInTheDocument()
    await userEvent.click(within(toolbar as HTMLElement).getByRole('button', { name: 'Sơ cấp 2' }))
    expect(onFilterChange).toHaveBeenCalledWith({ ...NO_FILTER, levelTagId: 'l2' })
  })

  it('keeps the filter sheet trigger accessible when no level tags exist', async () => {
    await renderWithRouter(<StoriesView {...props({ model: model({ levels: [] }) })} />)
    expect(screen.getByRole('button', { name: 'Lọc truyện' })).toBeInTheDocument()
  })

  it('frames an empty library state on the catalogue tab without a see-all link', async () => {
    await renderWithRouter(<StoriesView {...props({ model: model({ hero: null, library: [] }) })} />)
    expect(screen.getByText('Thêm truyện vào thư viện để đọc cả khi không có mạng.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Tất cả/ })).not.toBeInTheDocument()
  })

  it('says nothing matches and clears the filters (ST-C-STORIES-NO-MATCH, ACT-C-STORIES-CLEAR)', async () => {
    const onClear = vi.fn()
    await renderWithRouter(<StoriesView {...props({ onClear, model: model({ discover: [], filter: { ...NO_FILTER, levelTagId: 'l2' } }) })} />)
    expect(screen.getByText('Không có truyện khớp')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ bộ lọc' }))
    expect(onClear).toHaveBeenCalled()
  })

  it('opens the other filters in a sheet that says how many are on', async () => {
    const onFilterChange = vi.fn()
    await renderWithRouter(<StoriesView {...props({ onFilterChange, model: model({ sheetFilterCount: 1, filter: { ...NO_FILTER, learnableOnly: true } }) })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Lọc truyện, 1 bộ lọc đang bật' }))
    const learnable = await screen.findByRole('checkbox', { name: 'Chỉ truyện học được' })
    await userEvent.click(learnable)
    expect(onFilterChange).toHaveBeenCalledWith({ ...NO_FILTER, learnableOnly: false })
  })

  it('lists the whole library on its tab with a compact Obsidian stage header (ACT-C-STORIES-TAB)', async () => {
    const { container } = await renderWithRouter(<StoriesView {...props({ tab: 'library' })} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-story')
    expect(screen.getByRole('link', { name: 'Truyện' })).toHaveAttribute('href', '/stories')
    expect(screen.getByRole('heading', { level: 1, name: 'Thư viện của tôi' })).toBeInTheDocument()
    expect(screen.getByText('2 trong thư viện')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Thư viện của tôi' })).getAllByRole('link')).toHaveLength(2)
    assertScreenContracts(container)
  })

  it('sends an empty library to the catalogue (ST-C-STORIES-LIBRARY-EMPTY)', async () => {
    await renderWithRouter(<StoriesView {...props({ tab: 'library', model: model({ library: [] }) })} />)
    expect(screen.getByText('Thư viện của bạn còn trống')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem danh mục' })).toHaveAttribute('href', '/stories')
  })
})
