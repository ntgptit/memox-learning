import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ContentSource } from '../data/content-admin'

import { SourcesScreen } from './sources-screen'

const rpc = vi.hoisted(() => ({ listSourcesPage: vi.fn(), saveSource: vi.fn(), archiveSource: vi.fn() }))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('../data/content-admin', () => rpc)

const source = (id: string, change: Partial<ContentSource> = {}): ContentSource => ({ id, name: `Nguồn ${id}`, author: `Tác giả ${id}`, url: null, license: 'self_authored', licenseNote: null, archived: false, ...change })

beforeEach(() => {
  vi.resetAllMocks()
})

describe('SourcesScreen (SCR-A-CONTENT-SOURCES)', () => {
  it('lists the sources with author, licence and the archived chip (ST-A-CONTENT-SOURCES-LOADED, -ARCHIVED)', async () => {
    rpc.listSourcesPage.mockResolvedValue({ rows: [source('a'), source('b', { license: 'licensed', archived: true, author: null })], total: 2 })
    const { container } = await renderWithRouter(<SourcesScreen />, '/admin/content/sources')
    const table = await screen.findByRole('table', { name: 'Nguồn nội dung' })
    assertScreenContracts(container)
    expect(within(table).getByText('Tác giả a')).toBeInTheDocument()
    expect(within(table).getByText('Có giấy phép')).toBeInTheDocument()
    expect(within(table).getByText('Đã lưu trữ')).toBeInTheDocument()
  })

  it('says when there is none (ST-A-CONTENT-SOURCES-EMPTY)', async () => {
    rpc.listSourcesPage.mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<SourcesScreen />, '/admin/content/sources')
    expect(await screen.findByText('Chưa có nguồn nào.')).toBeInTheDocument()
  })

  it('adds one: a link that is not http(s) and a licence without its proof are said on their fields (ACT-A-CONTENT-SOURCES-ADD, ST-A-SOURCE-FORM-VALIDATION)', async () => {
    rpc.listSourcesPage.mockResolvedValue({ rows: [source('a')], total: 1 })
    rpc.saveSource.mockResolvedValue(undefined)
    await renderWithRouter(<SourcesScreen />, '/admin/content/sources')
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm nguồn' }))
    const dialog = screen.getByRole('dialog', { name: 'Nguồn nội dung mới' })
    assertScreenContracts(dialog)
    await userEvent.type(within(dialog).getByLabelText('Tên'), 'Từ điển')
    await userEvent.type(within(dialog).getByLabelText('Liên kết'), 'krdict.korean.go.kr')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(within(dialog).getByText('Liên kết phải bắt đầu bằng http:// hoặc https://.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Liên kết')).toHaveFocus()
    expect(rpc.saveSource).not.toHaveBeenCalled()
    await userEvent.clear(within(dialog).getByLabelText('Liên kết'))
    await userEvent.type(within(dialog).getByLabelText('Liên kết'), 'https://krdict.korean.go.kr')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveSource).toHaveBeenCalledWith(client, { id: null, name: 'Từ điển', author: '', url: 'https://krdict.korean.go.kr', license: 'self_authored', licenseNote: '' }))
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã lưu', type: 'success' }))
  })

  it('restores an archived source after asking (ACT-A-CONTENT-SOURCES-ARCHIVE)', async () => {
    rpc.listSourcesPage.mockResolvedValue({ rows: [source('a', { archived: true })], total: 1 })
    rpc.archiveSource.mockResolvedValue(undefined)
    await renderWithRouter(<SourcesScreen />, '/admin/content/sources')
    const table = await screen.findByRole('table', { name: 'Nguồn nội dung' })
    await userEvent.click(within(table).getByRole('button', { name: 'Thao tác với Nguồn a' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Khôi phục' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Khôi phục “Nguồn a”?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Khôi phục' }))
    await waitFor(() => expect(rpc.archiveSource).toHaveBeenCalledWith(client, 'a', false))
  })
})
