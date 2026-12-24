import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { EbookSummary } from '../domain/ebook-models'

import { EbookShelfView, type EbookShelfViewProps } from './ebook-shelf-view'

function book(id: string, overrides: Partial<EbookSummary> = {}): EbookSummary {
  return {
    id,
    seriesId: 'series-1',
    seriesTitle: 'Tiếng Hàn tổng hợp',
    slug: id,
    title: `Tiếng Hàn tổng hợp · ${id}`,
    level: 'Sơ cấp 1',
    templateKey: 'korean-general/book-1',
    fidelityTier: 'crafted_page',
    sourceLanguageId: 5,
    coverMediaId: null,
    chapterCount: 15,
    inLibrary: false,
    downloadedOnDevice: false,
    lastChapterId: null,
    lastReadAt: null,
    completionPct: 0,
    ...overrides,
  }
}

const reading = book('eb-1', { lastChapterId: 'ch-1', completionPct: 20, inLibrary: true, downloadedOnDevice: true })
const second = book('eb-2', { level: 'Sơ cấp 2' })
const grammar = book('eb-9', { seriesId: 'series-2', seriesTitle: 'Ngữ pháp thông dụng', title: 'Ngữ pháp thông dụng · Sơ cấp' })

function props(overrides: Partial<EbookShelfViewProps> = {}): EbookShelfViewProps {
  return {
    status: 'ready',
    filter: 'all',
    levelFilter: null,
    allBooksCount: 3,
    libraryCount: 1,
    levels: ['Sơ cấp 1', 'Sơ cấp 2'],
    stage: { kind: 'continue', book: reading },
    seriesGroups: [
      { seriesId: 'series-1', title: 'Tiếng Hàn tổng hợp', description: 'Giáo trình tương tác', books: [reading, second] },
      { seriesId: 'series-2', title: 'Ngữ pháp thông dụng', description: null, books: [grammar] },
    ],
    coverUrls: {},
    onFilterChange: vi.fn(),
    onLevelFilterChange: vi.fn(),
    onClearFilters: vi.fn(),
    onRetry: vi.fn(),
    ...overrides,
  }
}

const matchMedia = window.matchMedia
const asDesktop = () => {
  window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
}

describe('EbookShelfView (SCR-C-EBOOKS)', () => {
  afterEach(() => {
    window.matchMedia = matchMedia
  })

  it('puts the dark block first on a phone, then the Books and Stories switch, then one shelf of rows (ST-C-EBOOKS-LOADED)', async () => {
    const { container } = await renderWithRouter(<EbookShelfView {...props()} />)
    const frame = container.querySelector('[data-launch-state="ready"]')
    expect(frame).toHaveClass('bg-background')
    expect(container.querySelector('[data-slot="stage-page-shell"]')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Sách giáo trình' })).toHaveClass('sr-only')
    const band = container.querySelector('[data-part="band"]')
    const bar = container.querySelector('[data-part="ph"]')
    expect(band).not.toBeNull()
    expect(bar).not.toBeNull()
    expect(band!.compareDocumentPosition(bar!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(bar as HTMLElement).getByRole('navigation', { name: 'Chuyển mục Đọc' })).toBeInTheDocument()
    expect(band!.querySelector('nav')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Tiếng Hàn tổng hợp · eb-1', 'Tủ giáo trình'])
    const shelf = screen.getByRole('region', { name: 'Tủ giáo trình' })
    expect(within(shelf).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Tiếng Hàn tổng hợp', 'Ngữ pháp thông dụng'])
    expect(within(shelf).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/ebooks/eb-1', '/ebooks/eb-2', '/ebooks/eb-9'])
    expect(within(shelf).getByRole('list', { name: 'Tiếng Hàn tổng hợp' })).toHaveClass('divide-y')
    expect(within(shelf).queryByText('Giáo trình tương tác')).not.toBeInTheDocument()
    expect(container.querySelectorAll('[data-primary-action]')).toHaveLength(1)
    expect(container.querySelector('[data-filter-bar]')).toBeNull()
    assertScreenContracts(container)
  })

  it('shows the page name and covers from the tablet width, without the switch the top bar already has', async () => {
    asDesktop()
    const { container } = await renderWithRouter(<EbookShelfView {...props()} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Sách giáo trình' })).not.toHaveClass('sr-only')
    expect(container.querySelector('[data-part="ph"]')).toBeNull()
    const shelf = screen.getByRole('region', { name: 'Tủ giáo trình' })
    expect(within(shelf).getByRole('list', { name: 'Tiếng Hàn tổng hợp' })).toHaveClass('grid', 'md:grid-cols-4', 'xl:grid-cols-7')
    expect(within(shelf).getByText('Giáo trình tương tác')).toBeInTheDocument()
    assertScreenContracts(container)
  })

  it('filters the one shelf by what is on the device and by level (ST-C-EBOOKS-LIBRARY-FILTER)', async () => {
    const onFilterChange = vi.fn()
    const onLevelFilterChange = vi.fn()
    const view = await renderWithRouter(<EbookShelfView {...props({ onFilterChange, onLevelFilterChange })} />)
    const downloaded = screen.getByRole('button', { name: 'Đã tải ngoại tuyến (1)' })
    expect(downloaded).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(downloaded)
    expect(onFilterChange).toHaveBeenCalledWith('library')
    await userEvent.click(screen.getByRole('button', { name: 'Sơ cấp 2' }))
    expect(onLevelFilterChange).toHaveBeenCalledWith('Sơ cấp 2')
    view.unmount()

    await renderWithRouter(<EbookShelfView {...props({ filter: 'library', levelFilter: 'Sơ cấp 2', onFilterChange, onLevelFilterChange })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Tất cả cấp độ' }))
    expect(onLevelFilterChange).toHaveBeenLastCalledWith(null)
    const pressed = screen.getByRole('button', { name: 'Đã tải ngoại tuyến (1)' })
    expect(pressed).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(pressed)
    expect(onFilterChange).toHaveBeenLastCalledWith('all')
  })

  it('leaves the level chips out when every book has the same level', async () => {
    await renderWithRouter(<EbookShelfView {...props({ levels: ['Sơ cấp 1'] })} />)
    expect(screen.queryByRole('button', { name: 'Tất cả cấp độ' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đã tải ngoại tuyến (1)' })).toBeInTheDocument()
  })

  it('keeps the dark block and says so plainly when the filters match no book', async () => {
    const onClearFilters = vi.fn()
    const { container } = await renderWithRouter(<EbookShelfView {...props({ seriesGroups: [], levelFilter: 'Sơ cấp 2', onClearFilters })} />)
    expect(container.querySelector('[data-part="band"]')).not.toBeNull()
    expect(screen.getByText('Không có cuốn sách nào phù hợp')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ bộ lọc' }))
    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })

  it('explains how to download when the downloaded filter is on and nothing is on the device', async () => {
    await renderWithRouter(<EbookShelfView {...props({ seriesGroups: [], filter: 'library', libraryCount: 0 })} />)
    expect(screen.getByText('Chưa có sách tải về ngoại tuyến')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xem tất cả sách' })).toBeInTheDocument()
  })

  it('says in the dark block that no book has a lesson yet, above the shelf', async () => {
    const { container } = await renderWithRouter(<EbookShelfView {...props({ stage: null })} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveTextContent('Chưa có bài học nào')
    expect(band).toContainElement(screen.getByRole('link', { name: 'Vào trang Học' }))
    expect(screen.getByRole('region', { name: 'Tủ giáo trình' })).toBeInTheDocument()
  })

  it('shows waiting frames of the block and the list while loading', async () => {
    const { container } = await renderWithRouter(<EbookShelfView {...props({ status: 'loading', stage: null, seriesGroups: [], allBooksCount: 0 })} />)
    expect(container.querySelector('[data-launch-state="loading"]')).toHaveClass('bg-background')
    expect(screen.getByRole('status', { name: 'Đang tải…' })).toHaveAttribute('aria-busy', 'true')
    expect(container.querySelector('[data-part="band"]')).not.toBeNull()
    expect(container.querySelector('[data-part="ph"]')).not.toBeNull()
  })

  it('says in the dark block that the shelf failed and offers a retry, the switch still under it on a phone', async () => {
    const onRetry = vi.fn()
    const { container } = await renderWithRouter(<EbookShelfView {...props({ status: 'error', stage: null, seriesGroups: [], allBooksCount: 0, onRetry })} />)
    expect(container.querySelector('[data-launch-state="error"]')).not.toBeNull()
    const band = container.querySelector('[data-part="band"]')
    const bar = container.querySelector('[data-part="ph"]')
    expect(band).toContainElement(screen.getByRole('button', { name: 'Thử lại' }))
    expect(band!.compareDocumentPosition(bar!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('Không thể tải danh sách ebook')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('says in the dark block that there is no book yet, with a way to keep studying (ST-C-EBOOKS-EMPTY)', async () => {
    const { container } = await renderWithRouter(<EbookShelfView {...props({ stage: null, seriesGroups: [], allBooksCount: 0, libraryCount: 0, levels: [] })} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveTextContent('Chưa có sách giáo trình nào')
    expect(band!.querySelector('[data-slot="cover-illustration"]')).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Vào trang Học' })).toHaveAttribute('href', '/study')
    expect(band).toContainElement(screen.getByRole('link', { name: 'Vào trang Học' }))
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    expect(container.querySelector('[data-part="ph"]')).not.toBeNull()
  })
})
