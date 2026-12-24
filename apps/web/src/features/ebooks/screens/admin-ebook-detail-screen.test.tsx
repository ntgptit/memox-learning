import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { resetToasts, useToasts } from '@/shared/hooks/use-toast'

import { renderWithRouter } from '../../../../tests/router'
import type { AdminEbookDetailData, AdminEbookStatus } from '../domain/ebook-admin-models'

import { AdminEbookDetailScreen } from './admin-ebook-detail-screen'

const mockLoadDetail = vi.fn()
const mockPublishMedia = vi.fn()
const mockRpc = vi.fn()

vi.mock('@/infrastructure/supabase/client', () => ({
  getSupabaseClient: () => ({
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (table: string) => ({
      select: () => ({ in: () => Promise.resolve({ data: null, error: { code: '42501', message: `permission denied for table ${table}` } }) }),
    }),
  }),
}))

vi.mock('../data/ebook-admin-api', async () => {
  const actual = await vi.importActual<typeof import('../data/ebook-admin-api')>('../data/ebook-admin-api')
  return {
    ...actual,
    loadAdminEbookDetail: (...args: unknown[]) => mockLoadDetail(...args),
  }
})

vi.mock('@/features/media', async () => {
  const actual = await vi.importActual<typeof import('@/features/media')>('@/features/media')
  return { ...actual, publishMedia: (...args: unknown[]) => mockPublishMedia(...args) }
})

const STAMP = '2026-12-24T00:00:00Z'

function makeData(status: AdminEbookStatus, overrides: Partial<AdminEbookDetailData> = {}, coverMediaId: string | null = null): AdminEbookDetailData {
  return {
    book: {
      id: 'eb-1',
      seriesId: 'ser-1',
      slug: 'korean-general-1',
      title: 'Sơ cấp 1',
      level: 'A1',
      templateKey: 'korean-general/book-1',
      fidelityTier: 'crafted',
      sourceLanguageId: 5,
      coverMediaId,
      accessMode: 'public_authenticated',
      status,
      updatedAt: STAMP,
    },
    series: { id: 'ser-1', slug: 'korean-general', title: 'Tiếng Hàn tổng hợp', description: '', languageId: 5, coverMediaId: null, status: 'published', sortOrder: 1, updatedAt: STAMP },
    allSeries: [],
    translations: [{ ebookId: 'eb-1', languageId: 2, status: 'published', position: 1 }],
    chapters: [
      { id: 'ch-1', ebookId: 'eb-1', chapterNumber: 1, title: '제1과', pageLabelRange: '', status: 'published', publishedRevisionId: 'rev-1', publishedRevisionNumber: 1, updatedAt: STAMP },
      { id: 'ch-2', ebookId: 'eb-1', chapterNumber: 2, title: '제2과', pageLabelRange: '', status: 'draft', publishedRevisionId: null, publishedRevisionNumber: null, updatedAt: STAMP },
    ],
    audioTracks: [],
    languages: [
      { id: 2, code: 'vi', name: 'Vietnamese' },
      { id: 5, code: 'ko', name: 'Korean' },
    ],
    ...overrides,
  }
}

function ToastTitles() {
  return <output data-testid="toasts">{useToasts().map((toast) => String(toast.title)).join('|')}</output>
}

async function openScreen(data: AdminEbookDetailData) {
  mockLoadDetail.mockResolvedValue(data)
  await renderWithRouter(
    <>
      <AdminEbookDetailScreen ebookId="eb-1" />
      <ToastTitles />
    </>,
    '/admin/ebooks/eb-1',
  )
  await screen.findByRole('heading', { level: 1, name: 'Sơ cấp 1' })
}

async function openCheck() {
  await userEvent.click(screen.getByRole('button', { name: 'Xuất bản sách' }))
  const dialog = await screen.findByRole('alertdialog')
  return { dialog, confirm: within(dialog).getByRole('button', { name: 'Xuất bản sách' }) }
}

describe('publishing a whole ebook (ST-A-EBOOK-DETAIL-PUBLISH-CONFIRM)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetToasts()
    mockRpc.mockResolvedValue({ data: 'eb-1', error: null })
    mockPublishMedia.mockResolvedValue(undefined)
  })

  it('names the chapters learners will not see, then publishes and reloads', async () => {
    await openScreen(makeData('draft'))
    const { dialog, confirm } = await openCheck()
    expect(within(dialog).getByText('1/2 bài đã phát hành')).toBeInTheDocument()
    expect(within(dialog).getByText('Chưa phát hành: Bài 2. Người học chưa thấy các bài này.')).toBeInTheDocument()

    await userEvent.click(confirm)

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(mockRpc).toHaveBeenCalledExactlyOnceWith('fc_ebooks_publish_book', { p_ebook_id: 'eb-1' })
    expect(mockLoadDetail).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('toasts')).toHaveTextContent('Đã xuất bản sách.')
  })

  it('cannot be confirmed without a published chapter or a published language', async () => {
    await openScreen(makeData('draft', { chapters: [], translations: [] }))
    const { dialog, confirm } = await openCheck()
    expect(confirm).toBeDisabled()
    expect(within(dialog).getByText('Chưa có bài nào được phát hành')).toBeInTheDocument()
    expect(within(dialog).getByText('Chưa có ngôn ngữ dịch nào được xuất bản')).toBeInTheDocument()
  })

  it('warns that a book with limited access stays hidden from learners', async () => {
    const data = makeData('draft')
    await openScreen({ ...data, book: data.book === null ? null : { ...data.book, accessMode: 'class_assigned' } })
    const { dialog, confirm } = await openCheck()
    expect(within(dialog).getByText('Quyền truy cập: Giao theo lớp')).toBeInTheDocument()
    expect(confirm).toBeEnabled()
  })

  it('publishes a book with a published cover without touching the cover', async () => {
    await openScreen(makeData('draft', {}, 'cover-1'))
    const { confirm } = await openCheck()
    await userEvent.click(confirm)
    await waitFor(() => expect(screen.getByTestId('toasts')).toHaveTextContent('Đã xuất bản sách.'))
    expect(mockRpc).toHaveBeenCalledExactlyOnceWith('fc_ebooks_publish_book', { p_ebook_id: 'eb-1' })
    expect(mockPublishMedia).not.toHaveBeenCalled()
  })

  it('publishes a draft cover when the server asks for it, then the book', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { code: '23514', hint: 'ebook_cover_not_published' } })
    await openScreen(makeData('draft', {}, 'cover-1'))
    const { confirm } = await openCheck()
    await userEvent.click(confirm)
    await waitFor(() => expect(screen.getByTestId('toasts')).toHaveTextContent('Đã xuất bản sách.'))
    expect(mockPublishMedia).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'cover-1')
    expect(mockRpc).toHaveBeenCalledTimes(2)
  })

  it('says why the server refused and reloads', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '23514', hint: 'ebook_without_published_language' } })
    await openScreen(makeData('draft'))
    const { confirm } = await openCheck()
    await userEvent.click(confirm)
    await waitFor(() => expect(screen.getByTestId('toasts')).toHaveTextContent('Chưa xuất bản được: sách chưa có ngôn ngữ dịch nào được xuất bản.'))
    expect(mockLoadDetail).toHaveBeenCalledTimes(2)
  })

  it('offers no publish action on a published book', async () => {
    await openScreen(makeData('published'))
    expect(screen.queryByRole('button', { name: 'Xuất bản sách' })).not.toBeInTheDocument()
  })

  it.each([
    ['draft', false],
    ['published', true],
  ] as const)('the edit form of a %s book offers "Đã xuất bản": %s', async (status, offered) => {
    await openScreen(makeData(status))
    await userEvent.click(screen.getByRole('button', { name: 'Sửa thông tin sách' }))
    const form = await screen.findByRole('dialog')
    await userEvent.click(within(form).getByRole('combobox', { name: 'Trạng thái' }))
    await screen.findByRole('option', { name: 'Đã lưu trữ' })
    expect(screen.queryByRole('option', { name: 'Đã xuất bản' }) !== null).toBe(offered)
  })
})
