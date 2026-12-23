import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import type { EbookSummary } from '../domain/ebook-models'
import type { EbookShelfStage } from '../domain/ebook-shelf-model'

import { EbookHubStage, EbookHubStageSkeleton } from './ebook-hub-stage'

function book(overrides: Partial<EbookSummary> = {}): EbookSummary {
  return {
    id: 'eb-1',
    seriesId: 'series-1',
    seriesTitle: 'Tiếng Hàn tổng hợp',
    slug: 'book-1',
    title: 'Tiếng Hàn tổng hợp · Sơ cấp 1',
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

const keepReading: EbookShelfStage = { kind: 'continue', book: book({ lastChapterId: 'ch-3', completionPct: 45, inLibrary: true, downloadedOnDevice: true }) }

const matchMedia = window.matchMedia

describe('EbookHubStage (SCR-C-EBOOKS)', () => {
  afterEach(() => {
    window.matchMedia = matchMedia
  })

  it('holds the book in progress: the share read and the only filled button (ST-C-EBOOKS-LOADED)', async () => {
    const { container } = await renderWithRouter(<EbookHubStage stage={keepReading} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'rounded-4xl')
    expect(band?.parentElement).toHaveClass('rounded-4xl', 'shadow-paper-lift')
    expect(screen.getByText('Đang học')).toHaveClass('rounded-full', 'bg-card')
    expect(screen.getByRole('heading', { level: 2, name: 'Tiếng Hàn tổng hợp · Sơ cấp 1' })).toHaveClass('type-title', 'line-clamp-2')
    expect(container.querySelector('[data-part="band/meta"]')).toHaveTextContent('15 bài học · Đã tải ngoại tuyến')
    expect(container.querySelector('[data-part="band/score/b"]')).toHaveTextContent('45%')
    expect(container.querySelector('[data-part="band/score/b"]')).toHaveClass('type-score')
    expect(container.querySelector('[data-part="band/score/u"]')).toHaveTextContent('đã đọc')
    expect(container.querySelector('[data-part="band/score"]')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByRole('progressbar', { name: 'Hoàn thành 45%' })).toBeInTheDocument()
    const primary = screen.getByRole('link', { name: 'Đọc tiếp' })
    expect(primary).toHaveAttribute('href', '/ebooks/eb-1/chapters/ch-3')
    expect(primary).toHaveAttribute('data-primary-action')
    expect(container.querySelectorAll('[data-primary-action]')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Xem mục lục' })).toHaveAttribute('href', '/ebooks/eb-1')
  })

  it('says how many exercises are checked when the book has exercises', async () => {
    const stage: EbookShelfStage = { kind: 'continue', book: book({ lastChapterId: 'ch-3', completionPct: 45, exerciseChecked: 12, exerciseTotal: 10 }) }
    const { container } = await renderWithRouter(<EbookHubStage stage={stage} />)
    expect(container.querySelector('[data-part="band/meta-2"]')).toHaveTextContent('Bài tập 10/10 câu')
    expect(screen.getByRole('progressbar', { name: 'Đã đọc 45%' })).toBeInTheDocument()
  })

  it('opens the book page when progress has no lesson to resume', async () => {
    const stage: EbookShelfStage = { kind: 'continue', book: book({ completionPct: 30 }) }
    const { container } = await renderWithRouter(<EbookHubStage stage={stage} />)
    expect(screen.getByRole('link', { name: 'Mở sách' })).toHaveAttribute('href', '/ebooks/eb-1')
    expect(screen.queryByRole('link', { name: 'Xem mục lục' })).not.toBeInTheDocument()
    expect(container.querySelectorAll('[data-primary-action]')).toHaveLength(1)
  })

  it('keeps the cover as decoration inside the block', async () => {
    const { container } = await renderWithRouter(<EbookHubStage stage={keepReading} />)
    const cover = container.querySelector('[data-part="band/scl"]')
    expect(cover).toHaveAttribute('aria-hidden', 'true')
    expect(cover?.querySelector('[data-slot="story-book"]')).not.toBeNull()
    expect(cover).toHaveClass('self-center', 'large-type:hidden')
  })

  it('shows the level on the cover only where the cover is wide enough to hold it', async () => {
    const phone = await renderWithRouter(<EbookHubStage stage={keepReading} />)
    expect(phone.container.querySelector('[data-part="band/scl"] [data-chip]')).toBeNull()
    phone.unmount()
    window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
    const desktop = await renderWithRouter(<EbookHubStage stage={keepReading} />)
    expect(desktop.container.querySelector('[data-part="band/scl"] [data-chip]')).toHaveTextContent('Sơ cấp 1')
  })

  it('invites a downloaded book that was never opened, with its lessons as the figure', async () => {
    const stage: EbookShelfStage = { kind: 'start', book: book({ inLibrary: true, downloadedOnDevice: true }) }
    const { container } = await renderWithRouter(<EbookHubStage stage={stage} />)
    expect(container.querySelector('[data-part="band/lb"]')).toHaveTextContent('Đã tải ngoại tuyến')
    expect(container.querySelector('[data-part="band/meta"]')).toHaveTextContent('Sơ cấp 1')
    expect(container.querySelector('[data-part="band/score/b"]')).toHaveTextContent('15')
    expect(container.querySelector('[data-part="band/score/u"]')).toHaveTextContent('bài học')
    expect(container.querySelector('[data-part="band/score"]')).not.toHaveAttribute('aria-hidden')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    const primary = screen.getByRole('link', { name: 'Mở sách' })
    expect(primary).toHaveAttribute('href', '/ebooks/eb-1')
    expect(primary).toHaveAttribute('data-primary-action')
    expect(screen.queryByRole('link', { name: 'Xem mục lục' })).not.toBeInTheDocument()
  })

  it('invites the first book of the shelf when nothing is downloaded', async () => {
    const { container } = await renderWithRouter(<EbookHubStage stage={{ kind: 'start', book: book({ level: null }) }} />)
    expect(container.querySelector('[data-part="band/lb"]')).toHaveTextContent('Bắt đầu đọc')
    expect(container.querySelector('[data-part="band/meta"]')).toBeNull()
  })

  it('shows a waiting frame of the same block while the shelf loads', async () => {
    const { container } = await renderWithRouter(<EbookHubStageSkeleton />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'rounded-4xl')
    expect(screen.getByRole('status', { name: 'Đang tải…' })).toHaveAttribute('aria-busy', 'true')
  })
})
