import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AdminEbookDetailData } from '../domain/ebook-admin-models'

import { AdminEbookDetailView } from './admin-ebook-detail-view'

const DATA: AdminEbookDetailData = {
  book: {
    id: 'eb-1',
    seriesId: 'ser-1',
    slug: 'korean-general-1',
    title: 'Tiếng Hàn tổng hợp · Sơ cấp 1',
    level: 'A1',
    templateKey: 'korean-general/book-1',
    fidelityTier: 'crafted',
    sourceLanguageId: 5,
    coverMediaId: null,
    accessMode: 'public_authenticated',
    status: 'published',
    updatedAt: '2026-12-10T00:00:00Z',
  },
  series: {
    id: 'ser-1',
    slug: 'korean-general',
    title: 'Tiếng Hàn tổng hợp',
    description: '',
    languageId: 5,
    coverMediaId: null,
    status: 'published',
    sortOrder: 1,
    updatedAt: '2026-12-10T00:00:00Z',
  },
  allSeries: [],
  translations: [{ ebookId: 'eb-1', languageId: 2, status: 'published', position: 1 }],
  chapters: [
    {
      id: 'ch-1',
      ebookId: 'eb-1',
      chapterNumber: 1,
      title: '제1과 소개',
      pageLabelRange: '31–50',
      status: 'published',
      publishedRevisionId: 'rev-1',
      publishedRevisionNumber: 1,
      updatedAt: '2026-12-10T00:00:00Z',
    },
  ],
  audioTracks: [],
  languages: [
    { id: 2, code: 'vi', name: 'Vietnamese' },
    { id: 5, code: 'ko', name: 'Korean' },
  ],
}

const noop = vi.fn()

describe('AdminEbookDetailView (SCR-A-EBOOK-DETAIL)', () => {
  it('renders book header, translation languages, and chapter DataTable with clean screen contracts', async () => {
    const { container } = await renderWithRouter(
      <AdminEbookDetailView
        status="ready"
        data={DATA}
        busy={false}
        readyToPublish={false}
        onPublishBook={noop}
        onRetry={noop}
        onEditBook={noop}
        onSetTranslationLanguage={noop}
        onNewChapter={noop}
        onEditChapter={noop}
        dialog={null}
      />,
      '/admin/ebooks/eb-1',
    )
    expect(screen.getByRole('heading', { name: 'Tiếng Hàn tổng hợp · Sơ cấp 1', level: 1 })).toBeInTheDocument()
    expect(screen.getAllByText('제1과 소개').length).toBeGreaterThan(0)
    assertScreenContracts(container)
  })

  it('renders loading, error, and notFound states cleanly', async () => {
    const loading = await renderWithRouter(
      <AdminEbookDetailView
        status="loading"
        data={null}
        busy={false}
        readyToPublish={false}
        onPublishBook={noop}
        onRetry={noop}
        onEditBook={noop}
        onSetTranslationLanguage={noop}
        onNewChapter={noop}
        onEditChapter={noop}
        dialog={null}
      />,
      '/admin/ebooks/eb-1',
    )
    assertScreenContracts(loading.container)
    loading.unmount()

    const failed = await renderWithRouter(
      <AdminEbookDetailView
        status="error"
        data={null}
        busy={false}
        readyToPublish={false}
        onPublishBook={noop}
        onRetry={noop}
        onEditBook={noop}
        onSetTranslationLanguage={noop}
        onNewChapter={noop}
        onEditChapter={noop}
        dialog={null}
      />,
      '/admin/ebooks/eb-1',
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()
    assertScreenContracts(failed.container)
    failed.unmount()

    const missing = await renderWithRouter(
      <AdminEbookDetailView
        status="notFound"
        data={null}
        busy={false}
        readyToPublish={false}
        onPublishBook={noop}
        onRetry={noop}
        onEditBook={noop}
        onSetTranslationLanguage={noop}
        onNewChapter={noop}
        onEditChapter={noop}
        dialog={null}
      />,
      '/admin/ebooks/eb-1',
    )
    assertScreenContracts(missing.container)
  })
})
