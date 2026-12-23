import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import type { EbookSummary } from '../domain/ebook-models'

import { EbookRow, EbookRowList } from './ebook-row'

function book(overrides: Partial<EbookSummary> = {}): EbookSummary {
  return {
    id: 'eb-3',
    seriesId: 'series-1',
    seriesTitle: 'Tiếng Hàn tổng hợp',
    slug: 'book-3',
    title: 'Tiếng Hàn tổng hợp · Trung cấp 3',
    level: 'Trung cấp 3',
    templateKey: 'korean-general/book-3',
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

async function renderRow(value: EbookSummary) {
  return renderWithRouter(
    <EbookRowList label="Tiếng Hàn tổng hợp" part="books">
      <EbookRow book={value} part="books/bkw" />
    </EbookRowList>,
  )
}

describe('EbookRow (SCR-C-EBOOKS)', () => {
  it('is one link to the book page with a small cover, the whole name and one line of facts', async () => {
    const { container } = await renderRow(book())
    const list = screen.getByRole('list', { name: 'Tiếng Hàn tổng hợp' })
    expect(list).toHaveAttribute('data-part', 'books')
    expect(list).toHaveClass('divide-y', 'border-y')
    const link = within(list).getByRole('link')
    expect(link).toHaveAttribute('href', '/ebooks/eb-3')
    expect(link).toHaveClass('min-h-20')
    expect(within(list).getAllByRole('link')).toHaveLength(1)
    expect(screen.getByText('Tiếng Hàn tổng hợp · Trung cấp 3', { selector: '[data-free-name]' })).toHaveClass('line-clamp-2', 'type-item')
    expect(screen.getByText('Trung cấp 3 · 15 bài học').parentElement).toHaveClass('type-meta')
    expect(container.querySelector('[data-slot="story-book"]')).not.toBeNull()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByText('Đã tải')).not.toBeInTheDocument()
  })

  it('shows the share read once the book was opened', async () => {
    await renderRow(book({ completionPct: 40 }))
    expect(screen.getByRole('progressbar', { name: 'Hoàn thành 40%' })).toBeInTheDocument()
  })

  it('marks a book that is on the device', async () => {
    await renderRow(book({ inLibrary: true, downloadedOnDevice: true }))
    expect(screen.getByText('Đã tải')).toBeInTheDocument()
  })

  it('leaves the level out when the book has none', async () => {
    await renderRow(book({ level: null }))
    expect(screen.getByText('15 bài học')).toBeInTheDocument()
  })
})
