import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ContentTag } from '../data/content-admin'

import { TagsScreen } from './tags-screen'

const rpc = vi.hoisted(() => ({ listTagsPage: vi.fn(), saveTag: vi.fn(), archiveTag: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/content-admin', () => rpc)
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))

const tag = (id: string, change: Partial<ContentTag> = {}): ContentTag => ({ id, kind: 'topic', slug: `tag-${id}`, name: `Chủ đề ${id}`, sortOrder: 0, archived: false, ...change })

beforeEach(() => {
  vi.resetAllMocks()
})

describe('TagsScreen (SCR-A-CONTENT-TAGS)', () => {
  it('lists the tags with kind, slug and the archived chip (ST-A-CONTENT-TAGS-LOADED, -ARCHIVED)', async () => {
    rpc.listTagsPage.mockResolvedValue({ rows: [tag('a'), tag('b', { kind: 'exam', archived: true })], total: 2 })
    const { container } = await renderWithRouter(<TagsScreen />, '/admin/content/tags')
    const table = await screen.findByRole('table', { name: 'Thẻ phân loại' })
    assertScreenContracts(container)
    expect(within(table).getByText('Chủ đề a')).toBeInTheDocument()
    expect(within(table).getByText('tag-a')).toBeInTheDocument()
    expect(within(table).getByText('Kỳ thi')).toBeInTheDocument()
    expect(within(table).getByText('Đã lưu trữ')).toBeInTheDocument()
  })

  it('says when there is none, and offers a retry after a failure (ST-A-CONTENT-TAGS-EMPTY, -ERROR)', async () => {
    rpc.listTagsPage.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<TagsScreen />, '/admin/content/tags')
    expect(await screen.findByText('Không tải được danh sách.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Chưa có thẻ phân loại nào.')).toBeInTheDocument()
  })

  it('adds one: the slug follows the name, a wrong slug is said on the field, then it saves (ACT-A-CONTENT-TAGS-ADD, ST-A-TAG-FORM-VALIDATION, ACT-A-TAG-FORM-SAVE)', async () => {
    rpc.listTagsPage.mockResolvedValue({ rows: [tag('a')], total: 1 })
    rpc.saveTag.mockResolvedValue(undefined)
    await renderWithRouter(<TagsScreen />, '/admin/content/tags')
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm thẻ' }))
    const dialog = screen.getByRole('dialog', { name: 'Thẻ phân loại mới' })
    assertScreenContracts(dialog)
    await userEvent.type(within(dialog).getByLabelText('Tên'), 'Du lịch biển')
    const slug = within(dialog).getByLabelText('Mã')
    expect(slug).toHaveValue('du-lich-bien')
    await userEvent.clear(slug)
    await userEvent.type(slug, 'Sai mã!')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(within(dialog).getByText('Mã chỉ gồm chữ thường, số và dấu gạch ngang.')).toBeInTheDocument()
    expect(slug).toHaveAttribute('aria-invalid', 'true')
    expect(rpc.saveTag).not.toHaveBeenCalled()
    await userEvent.clear(slug)
    await userEvent.type(slug, 'du-lich-bien')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveTag).toHaveBeenCalledWith(client, { id: null, kind: 'topic', slug: 'du-lich-bien', name: 'Du lịch biển', sortOrder: 0 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(rpc.listTagsPage).toHaveBeenCalledTimes(2)
  })

  it('archives a tag from its row menu after asking, and views its facts (ACT-A-CONTENT-TAGS-ARCHIVE, -VIEW)', async () => {
    rpc.listTagsPage.mockResolvedValue({ rows: [tag('a')], total: 1 })
    rpc.archiveTag.mockResolvedValue(undefined)
    await renderWithRouter(<TagsScreen />, '/admin/content/tags')
    const table = await screen.findByRole('table', { name: 'Thẻ phân loại' })
    await userEvent.click(within(table).getByRole('button', { name: 'Thao tác với Chủ đề a' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xem chi tiết' }))
    expect(await screen.findByRole('dialog', { name: 'Chủ đề a' })).toHaveTextContent('tag-a')
    await userEvent.keyboard('{Escape}')
    await userEvent.click(within(table).getByRole('button', { name: 'Thao tác với Chủ đề a' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Lưu trữ' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Lưu trữ “Chủ đề a”?' })
    expect(rpc.archiveTag).not.toHaveBeenCalled()
    await userEvent.click(within(confirm).getByRole('button', { name: 'Lưu trữ' }))
    await waitFor(() => expect(rpc.archiveTag).toHaveBeenCalledWith(client, 'a', true))
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã lưu trữ', type: 'success' }))
  })

  it('says a taken slug when the server refuses with 23505 (ST-A-CONTENT-TAGS-SAVE-FAILED)', async () => {
    rpc.listTagsPage.mockResolvedValue({ rows: [tag('a')], total: 1 })
    rpc.saveTag.mockRejectedValue({ code: '23505' })
    await renderWithRouter(<TagsScreen />, '/admin/content/tags')
    const table = await screen.findByRole('table', { name: 'Thẻ phân loại' })
    await userEvent.click(within(table).getByRole('button', { name: 'Thao tác với Chủ đề a' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sửa' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa thẻ phân loại' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Mã này đã có trong loại này.', type: 'error' })))
    expect(screen.getByRole('dialog', { name: 'Sửa thẻ phân loại' })).toBeInTheDocument()
  })
})
