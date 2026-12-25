import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { CuratedTile } from '../screens/curated-model'

import { CuratedLibraryView, type CuratedLibraryViewProps } from './curated-library-view'

const tile = (id: string, title: string, overrides: Partial<CuratedTile> = {}): CuratedTile => ({
  id,
  word: '공항에서',
  wordLang: 'ko',
  title,
  pair: 'KO → VI',
  cardCount: 40,
  added: false,
  newer: false,
  ...overrides,
})

const library = (props: Partial<CuratedLibraryViewProps> = {}) =>
  renderWithRouter(
    <CuratedLibraryView
      status="ready"
      offline={false}
      onRetry={vi.fn()}
      tiles={[tile('a', 'Ở sân bay'), tile('b', 'Ở bệnh viện', { added: true })]}
      tags={[]}
      tag={null}
      onTagChange={vi.fn()}
      {...props}
    />,
  )

const realMatchMedia = window.matchMedia
const setDesktop = (desktop: boolean) => {
  window.matchMedia = (query: string) => ({ ...realMatchMedia(query), matches: desktop && query === '(min-width: 48rem)' })
}

describe('CuratedLibraryView (S20, SCR-C-CURATED-LIBRARY)', () => {
  afterEach(() => {
    window.matchMedia = realMatchMedia
  })

  it('announces loading with flat skeletons on bg-background (ST-C-CURATED-LIBRARY-LOADING)', async () => {
    const { container } = await library({ status: 'loading', tiles: [] })
    expect(container.firstElementChild).toHaveClass('bg-background')
    const status = screen.getByRole('status')
    expect(status).toBeInTheDocument()
    expect(status).toHaveClass('sr-only', 'type-meta')
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
    expect(container.querySelector('.bg-surface-raised')).toBeNull()
    assertScreenContracts(container)
  })

  it('says the library needs a connection and retries, keeping the area tabs (ST-C-CURATED-LIBRARY-ERROR, -OFFLINE, ACT-C-CURATED-LIBRARY-RETRY)', async () => {
    const onRetry = vi.fn()
    const { container } = await library({ status: 'error', offline: true, onRetry, tiles: [] })
    expect(screen.getByText('Không tải được bộ thẻ mẫu')).toBeInTheDocument()
    expect(screen.getByText('Cần có kết nối mạng. Kiểm tra mạng rồi thử lại.')).toBeInTheDocument()
    expect(screen.getByRole('alert').parentElement).not.toHaveClass('bg-surface-raised')
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Của tôi' })).toHaveAttribute('href', '/decks')
    assertScreenContracts(container)
  })

  it('says when nothing is published on a flat surface (ST-C-CURATED-LIBRARY-EMPTY)', async () => {
    const { container } = await library({ tiles: [] })
    expect(screen.getByText('Chưa có bộ thẻ mẫu nào')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="empty"]')).not.toBeNull()
    expect(container.querySelector('.bg-surface-raised')).toBeNull()
    assertScreenContracts(container)
  })

  it('lists the decks as flat divider rows on phone (ST-C-CURATED-LIBRARY-LOADED, ACT-C-CURATED-LIBRARY-OPEN)', async () => {
    setDesktop(false)
    const { container } = await library()
    expect(container.firstElementChild).toHaveClass('bg-background')
    const list = screen.getByRole('list', { name: 'Bộ thẻ mẫu' })
    expect(list).toHaveClass('divide-y', 'border-y')
    const link = within(list).getByRole('link', { name: 'Ở sân bay. 40 thẻ.' })
    expect(link).toHaveAttribute('href', '/curated/a')
    expect(link).not.toHaveClass('bg-surface-raised')
    expect(within(list).getByText('Đã thêm')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Bộ thẻ mẫu' })).toHaveAttribute('aria-current', 'page')
    expect(document.querySelector('[data-part="band"]')).toBeNull()
    assertScreenContracts(container)
  })

  it('lists the decks as curated index-card covers on desktop with the shared header (ST-C-CURATED-LIBRARY-LOADED)', async () => {
    setDesktop(true)
    const { container } = await library()
    expect(container.firstElementChild).toHaveClass('bg-background')
    const list = screen.getByRole('list', { name: 'Bộ thẻ mẫu' })
    expect(list).toHaveClass('grid', 'lg:grid-cols-4')
    expect(list.querySelectorAll('[data-slot="deck-cover"][data-kind="curated"]')).toHaveLength(2)
    expect(within(list).getByText('Đã thêm')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Bộ thẻ' })).toBeInTheDocument()
    assertScreenContracts(container)
  })

  it('filters by tag in a flat filter bar, and shows no chips without tags (ACT-C-CURATED-LIBRARY-TAG)', async () => {
    const { unmount } = await library()
    expect(screen.queryByRole('group', { name: 'Lọc theo chủ đề' })).toBeNull()
    unmount()
    const onTagChange = vi.fn()
    const { container } = await library({ tags: ['Du lịch', 'TOPIK I'], onTagChange })
    const filterBar = container.querySelector('[data-filter-bar]')
    expect(filterBar).not.toBeNull()
    expect(filterBar).not.toHaveClass('bg-surface-raised')
    expect(screen.getByRole('button', { name: 'Tất cả', pressed: true })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'TOPIK I' }))
    expect(onTagChange).toHaveBeenCalledWith('TOPIK I')
    assertScreenContracts(container)
  })
})
