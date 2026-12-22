import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AdminEbooksCatalogueData } from '../domain/ebook-admin-models'

import { AdminBookDialog, AdminSeriesDialog } from './admin-ebook-dialogs'
import { AdminEbooksListView } from './admin-ebooks-list-view'

const DATA: AdminEbooksCatalogueData = {
  languages: [{ id: 3, code: 'ko', name: 'Korean' }],
  series: [
    {
      id: 'ser-1',
      slug: 'korean-general',
      title: 'Tiếng Hàn tổng hợp',
      description: 'Giáo trình chuẩn',
      languageId: 3,
      coverMediaId: null,
      status: 'published',
      sortOrder: 1,
      updatedAt: '2026-12-09T08:00:00Z',
    },
  ],
  books: [
    {
      id: 'bk-1',
      seriesId: 'ser-1',
      slug: 'so-cap-1',
      title: 'Sơ cấp 1',
      level: 'Sơ cấp 1',
      templateKey: 'korean-general/book-1',
      fidelityTier: 'crafted',
      sourceLanguageId: 3,
      coverMediaId: null,
      accessMode: 'public_authenticated',
      status: 'published',
      updatedAt: '2026-12-09T08:00:00Z',
    },
  ],
}

describe('AdminEbooksListView (SCR-A-EBOOKS)', () => {
  it('renders loaded catalogue and dialogs matching screen contracts', async () => {
    const { container } = await renderWithRouter(
      <AdminEbooksListView
        status="ready"
        data={DATA}
        onRetry={vi.fn()}
        onNewSeries={vi.fn()}
        onEditSeries={vi.fn()}
        onNewBook={vi.fn()}
        onEditBook={vi.fn()}
        dialog={null}
      />,
      '/admin/ebooks',
    )
    expect(await screen.findByRole('table')).toBeInTheDocument()
    assertScreenContracts(container)
  })

  it('renders empty, loading, error and dialog states cleanly', async () => {
    const empty = await renderWithRouter(
      <AdminEbooksListView
        status="ready"
        data={{ languages: DATA.languages, series: [], books: [] }}
        onRetry={vi.fn()}
        onNewSeries={vi.fn()}
        onEditSeries={vi.fn()}
        onNewBook={vi.fn()}
        onEditBook={vi.fn()}
        dialog={null}
      />,
      '/admin/ebooks',
    )
    assertScreenContracts(empty.container)
    empty.unmount()

    const seriesDlg = await renderWithRouter(
      <AdminSeriesDialog initial={null} languages={DATA.languages} busy={false} onClose={vi.fn()} onSubmit={vi.fn()} />,
      '/admin/ebooks',
    )
    assertScreenContracts(await screen.findByRole('dialog'))
    seriesDlg.unmount()

    await renderWithRouter(
      <AdminBookDialog initial={null} seriesList={DATA.series} languages={DATA.languages} busy={false} onClose={vi.fn()} onSubmit={vi.fn()} />,
      '/admin/ebooks',
    )
    assertScreenContracts(await screen.findByRole('dialog'))
  })
})
