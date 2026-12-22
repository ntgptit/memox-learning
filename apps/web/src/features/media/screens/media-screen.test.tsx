import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { MediaAsset } from '../data/media-admin'

import { MediaScreen } from './media-screen'

const rpc = vi.hoisted(() => ({
  listMediaPage: vi.fn(),
  listMediaRules: vi.fn(),
  listMediaContextEntities: vi.fn(),
  getMediaAssetUsages: vi.fn(),
  updateMediaAssetContext: vi.fn(),
  uploadMedia: vi.fn(),
  publishMedia: vi.fn(),
  publishMediaBatch: vi.fn(),
  unpublishMedia: vi.fn(),
  deleteMedia: vi.fn(),
  readMediaUrl: vi.fn(),
  readMediaUrlGrant: vi.fn(),
  MediaRequestError: class extends Error {
    code: string
    constructor(code: string) {
      super(code)
      this.code = code
    }
  },
}))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
const net = vi.hoisted(() => ({ online: true }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('../data/media-admin', () => rpc)
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => net.online }))

const asset = (id: string, change: Partial<MediaAsset> = {}): MediaAsset => ({
  id,
  objectPath: `system/${id}.png`,
  kind: 'image',
  mimeType: 'image/png',
  sizeBytes: 640_000,
  originalName: `anh-${id}.png`,
  published: false,
  createdAt: '2026-12-08T03:00:00Z',
  module: null,
  contextEntityType: null,
  contextEntityId: null,
  contextEntityLabel: null,
  usageCount: 0,
  publishedUsageCount: 0,
  ...change,
})
const RULES = [{ mimeType: 'image/png', kind: 'image', extension: 'png', maxBytes: 5 * 1024 * 1024 }]
const ENTITIES = [
  { module: 'stories' as const, entityType: 'story' as const, entityId: '10000000-0000-4000-8000-000000000001', label: 'Truyện Alpha', sublabel: 'published', mediaCount: 1 },
]

beforeEach(() => {
  vi.resetAllMocks()
  net.online = true
  rpc.listMediaRules.mockResolvedValue(RULES)
  rpc.listMediaContextEntities.mockResolvedValue(ENTITIES)
  rpc.getMediaAssetUsages.mockResolvedValue([])
})

const openMenu = async (name: string) => {
  const table = await screen.findByRole('table', { name: 'Thư viện media' })
  await userEvent.click(within(table).getByRole('button', { name: `Thao tác với ${name}` }))
}

describe('MediaScreen (SCR-A-CONTENT-MEDIA)', () => {
  it('lists the files with kind, size and state (ST-A-CONTENT-MEDIA-LOADED, -STATUS)', async () => {
    rpc.listMediaPage.mockResolvedValue({ rows: [asset('a'), asset('b', { published: true })], total: 2 })
    const { container } = await renderWithRouter(<MediaScreen />, '/admin/content/media')
    const table = await screen.findByRole('table', { name: 'Thư viện media' })
    assertScreenContracts(container)
    expect(within(table).getByText('anh-a.png')).toBeInTheDocument()
    expect(within(table).getAllByText('625 KB')).toHaveLength(2)
    expect(within(table).getByText('Bản nháp')).toBeInTheDocument()
    expect(within(table).getByText('Đã xuất bản')).toBeInTheDocument()
  })

  it('says when there is none (ST-A-CONTENT-MEDIA-EMPTY)', async () => {
    rpc.listMediaPage.mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    expect(await screen.findByText('Chưa có tệp nào.')).toBeInTheDocument()
  })

  it('uploads a file: a wrong type is said on the field, then the file goes with its name (ACT-A-CONTENT-MEDIA-UPLOAD, ST-A-MEDIA-UPLOAD-VALIDATION, -SUCCESS)', async () => {
    rpc.listMediaPage.mockResolvedValue({ rows: [asset('a')], total: 1 })
    rpc.uploadMedia.mockResolvedValue('new-id')
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tải lên' })).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }))
    const dialog = screen.getByRole('dialog', { name: 'Tải tệp lên' })
    assertScreenContracts(within(dialog).getByText('Tệp').closest('[role="dialog"]') as HTMLElement)
    const input = within(dialog).getByLabelText('Tệp')
    await userEvent.upload(input, new File(['x'], 'ghi-chu.txt', { type: 'text/plain' }), { applyAccept: false })
    expect(within(dialog).getByText('Loại tệp này không được phép.')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tải lên' }))
    expect(rpc.uploadMedia).not.toHaveBeenCalled()
    const file = new File(['png'], 'san-bay.png', { type: 'image/png' })
    await userEvent.upload(input, file)
    expect(within(dialog).getByLabelText('Tên')).toHaveValue('san-bay.png')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tải lên' }))
    await waitFor(() => expect(rpc.uploadMedia).toHaveBeenCalledWith(client, file, 'san-bay.png'))
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã tải tệp lên', type: 'success' }))
  })

  it('publishes a draft after asking; a published file cannot be deleted until taken down (ACT-A-CONTENT-MEDIA-PUBLISH, -DELETE)', async () => {
    rpc.listMediaPage.mockResolvedValue({ rows: [asset('a'), asset('b', { published: true })], total: 2 })
    rpc.publishMedia.mockResolvedValue(undefined)
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    await openMenu('anh-b.png')
    expect(await screen.findByRole('menuitem', { name: 'Gỡ xuất bản trước khi xoá' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.keyboard('{Escape}')
    await openMenu('anh-a.png')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xuất bản' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Xuất bản tệp này?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Xuất bản' }))
    await waitFor(() => expect(rpc.publishMedia).toHaveBeenCalledWith(client, 'a'))
  })

  it('deletes a draft after asking and says the clean-up R2 still owes; a refusal is worded (ST-A-CONTENT-MEDIA-DELETE, -SAVE-FAILED)', async () => {
    rpc.listMediaPage.mockResolvedValue({ rows: [asset('a')], total: 1 })
    rpc.deleteMedia.mockRejectedValueOnce(new rpc.MediaRequestError('storage_unavailable')).mockResolvedValue({ cleanupPending: true })
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    await openMenu('anh-a.png')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá tệp' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Xoá tệp này?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Xoá tệp' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Kho lưu trữ tạm thời không dùng được. Thử lại sau.', type: 'error' })))
    await userEvent.click(within(confirm).getByRole('button', { name: 'Xoá tệp' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã xong, nhưng việc dọn tệp trên kho lưu trữ sẽ được thử lại sau.' })))
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã xoá tệp', type: 'success' }))
  })

  it('says the file rules could not be read beside Tải lên and reads only the rules again on retry (ST-A-CONTENT-MEDIA-RULES-ERROR)', async () => {
    rpc.listMediaPage.mockResolvedValue({ rows: [asset('a')], total: 1 })
    rpc.listMediaRules.mockReset()
    rpc.listMediaRules.mockRejectedValueOnce(new Error('503')).mockResolvedValue(RULES)
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    const notice = await screen.findByRole('alert')
    expect(notice).toHaveTextContent('Không đọc được quy tắc tệp nên chưa tải lên được.')
    expect(notice).toHaveAttribute('data-variant', 'destructive')
    expect(notice).not.toHaveTextContent('Đang ngoại tuyến')
    expect(screen.getByRole('button', { name: 'Tải lên' })).toBeDisabled()
    expect(within(screen.getByRole('table', { name: 'Thư viện media' })).getByText('anh-a.png')).toBeInTheDocument()
    expect(rpc.listMediaPage).toHaveBeenCalledTimes(1)
    await userEvent.click(within(notice).getByRole('button', { name: 'Thử lại' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tải lên' })).toBeEnabled())
    expect(rpc.listMediaRules).toHaveBeenCalledTimes(2)
    expect(rpc.listMediaPage).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows one offline notice, not a red one, when both reads fail offline (ST-A-CONTENT-MEDIA-RULES-OFFLINE)', async () => {
    net.online = false
    rpc.listMediaPage.mockRejectedValue(new Error('offline'))
    rpc.listMediaRules.mockRejectedValue(new Error('offline'))
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    await waitFor(() => expect(rpc.listMediaRules).toHaveBeenCalled())
    const notices = await screen.findAllByRole('alert')
    expect(notices).toHaveLength(1)
    expect(notices[0]).toHaveAttribute('data-variant', 'default')
    expect(notices[0]).toHaveTextContent('Đang ngoại tuyến. Kiểm tra kết nối rồi thử lại.')
    expect(screen.getByRole('button', { name: 'Tải lên' })).toBeDisabled()
  })

  it('says the file rules wait for the connection, not a red error, when only they fail offline (ST-A-CONTENT-MEDIA-RULES-OFFLINE)', async () => {
    net.online = false
    rpc.listMediaPage.mockResolvedValue({ rows: [asset('a')], total: 1 })
    rpc.listMediaRules.mockReset()
    rpc.listMediaRules.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(RULES)
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    const notice = await screen.findByRole('alert')
    expect(notice).toHaveAttribute('data-variant', 'default')
    expect(notice).toHaveTextContent('Không đọc được quy tắc tệp nên chưa tải lên được.')
    expect(notice).toHaveTextContent('Đang ngoại tuyến. Kiểm tra kết nối rồi thử lại.')
    expect(screen.getByRole('button', { name: 'Tải lên' })).toBeDisabled()
    await userEvent.click(within(notice).getByRole('button', { name: 'Thử lại' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tải lên' })).toBeEnabled())
    expect(rpc.listMediaPage).toHaveBeenCalledTimes(1)
  })

  it('opens a file from its row view through a signed address (ACT-A-CONTENT-MEDIA-OPEN)', async () => {
    rpc.listMediaPage.mockResolvedValue({ rows: [asset('a')], total: 1 })
    rpc.readMediaUrl.mockResolvedValue('https://signed.example/a.png')
    const tab = { opener: {}, location: { href: '' }, close: vi.fn() }
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    await openMenu('anh-a.png')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xem chi tiết' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'anh-a.png' })).getByRole('button', { name: 'Xem tệp' }))
    await waitFor(() => expect(tab.location.href).toBe('https://signed.example/a.png'))
    expect(tab.opener).toBeNull()
    open.mockRestore()
  })

  it('shows live usages in the detail sheet and retries on failure (ST-A-CONTENT-MEDIA-USAGE-LIST)', async () => {
    const storyId = '10000000-0000-4000-8000-000000000001'
    rpc.listMediaPage.mockResolvedValue({
      rows: [asset('a', { module: 'stories', contextEntityType: 'story', contextEntityId: storyId, contextEntityLabel: 'Truyện Alpha', usageCount: 1, publishedUsageCount: 1 })],
      total: 1,
    })
    rpc.getMediaAssetUsages
      .mockRejectedValueOnce(new Error('503'))
      .mockResolvedValueOnce([{ module: 'stories', entityType: 'story', entityId: storyId, entityLabel: 'Truyện Alpha', role: 'story_cover', usageState: 'published' }])
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    await openMenu('anh-a.png')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xem chi tiết' }))
    const dialog = await screen.findByRole('dialog', { name: 'anh-a.png' })
    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent('Không tải được danh sách nơi sử dụng.')
    await userEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }))
    expect(await within(dialog).findByText('Truyện · Ảnh bìa truyện')).toBeInTheDocument()
  })

  it('selects draft files and batch-publishes them keeping failed ones selected (ACT-A-CONTENT-MEDIA-BATCH-PUBLISH, ST-A-CONTENT-MEDIA-BATCH-SELECTION)', async () => {
    rpc.listMediaPage.mockResolvedValue({ rows: [asset('a'), asset('b'), asset('c', { published: true })], total: 3 })
    rpc.publishMediaBatch.mockResolvedValue({
      results: [
        { id: 'a', status: 'published', url: 'https://media.test/a.png' },
        { id: 'b', status: 'failed', errorCode: 'storage_unavailable', errorMessage: 'down' },
      ],
      summary: { total: 2, published: 1, alreadyPublished: 0, failed: 1, rolledBack: 0 },
    })
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    const table = await screen.findByRole('table', { name: 'Thư viện media' })
    expect(within(table).getByRole('checkbox', { name: 'Chọn anh-c.png' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Chọn anh-a.png' }))
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Chọn anh-b.png' }))
    expect(screen.getByText('Đã chọn 2 bản nháp')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Xuất bản đã chọn' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Xuất bản 2 tệp đã chọn?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Xuất bản' }))
    await waitFor(() => expect(rpc.publishMediaBatch).toHaveBeenCalledWith(client, ['a', 'b']))
    expect(await screen.findByText('Đã chọn 1 bản nháp')).toBeInTheDocument()
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Xuất bản được 1 tệp; 1 tệp lỗi vẫn đang được chọn để thử lại.', type: 'error' }))
  })

  it('reclassifies a system media asset into a module (ACT-A-CONTENT-MEDIA-RECLASSIFY)', async () => {
    rpc.listMediaPage.mockResolvedValue({ rows: [asset('a')], total: 1 })
    rpc.updateMediaAssetContext.mockResolvedValue(undefined)
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    await openMenu('anh-a.png')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Phân loại' }))
    const dialog = await screen.findByRole('dialog', { name: 'Phân loại tệp media' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.updateMediaAssetContext).toHaveBeenCalledWith(client, 'a', null))
  })

  it('shows retry alert when context entities read fails online (ST-A-CONTENT-MEDIA-ENTITIES-ERROR)', async () => {
    rpc.listMediaPage.mockResolvedValue({ rows: [asset('a')], total: 1 })
    rpc.listMediaContextEntities.mockReset()
    rpc.listMediaContextEntities.mockRejectedValueOnce(new Error('503')).mockResolvedValue(ENTITIES)
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Không tải được danh sách đối tượng để lọc theo phân hệ.')
    await userEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('switches between table and grid view and offers inline audio playback (ST-A-CONTENT-MEDIA-GRID, ACT-A-CONTENT-MEDIA-VIEW)', async () => {
    rpc.listMediaPage.mockResolvedValue({
      rows: [asset('img1'), asset('aud1', { kind: 'audio', mimeType: 'audio/mpeg', originalName: 'track-01.mp3' })],
      total: 2,
    })
    rpc.readMediaUrl.mockResolvedValue('https://signed.example/media')
    rpc.readMediaUrlGrant.mockResolvedValue({ url: 'https://signed.example/media', expiresAt: null })
    await renderWithRouter(<MediaScreen />, '/admin/content/media')
    const table = await screen.findByRole('table', { name: 'Thư viện media' })
    expect(within(table).getByRole('button', { name: 'Phát track-01.mp3' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Lưới' }))
    expect(screen.queryByRole('table', { name: 'Thư viện media' })).toBeNull()
    const grid = screen.getByRole('list', { name: 'Thư viện media' })
    expect(within(grid).getByText('anh-img1.png')).toBeInTheDocument()
    expect(within(grid).getByRole('button', { name: 'Phát track-01.mp3' })).toBeInTheDocument()
  })
})
