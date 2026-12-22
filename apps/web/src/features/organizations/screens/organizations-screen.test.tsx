import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AdminOrgRow } from '../data/org-admin'

import { OrganizationsScreen } from './organizations-screen'

const rpc = vi.hoisted(() => ({ listOrganizationsPage: vi.fn(), createOrganization: vi.fn(), transferOrgOwner: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/org-admin', () => rpc)

const org = (id: string, change: Partial<AdminOrgRow> = {}): AdminOrgRow => ({
  id,
  name: `Trung tâm ${id}`,
  status: 'active',
  createdAt: '2026-10-01T00:00:00Z',
  memberCount: 12,
  owners: [{ userId: `o-${id}`, email: `${id}@example.com`, displayName: `Hiệu trưởng ${id}` }],
  hasActiveOwner: true,
  ...change,
})

beforeEach(() => {
  vi.resetAllMocks()
})

describe('OrganizationsScreen (SCR-A-ORGS)', () => {
  it('lists the organisations with owner, state and members, each opening its page (ST-A-ORGS-LOADED, -SUSPENDED, ACT-A-ORGS-OPEN)', async () => {
    rpc.listOrganizationsPage.mockResolvedValue({ rows: [org('a'), org('b', { status: 'suspended' }), org('c', { owners: [], hasActiveOwner: false })], total: 3 })
    const { container } = await renderWithRouter(<OrganizationsScreen onCreated={vi.fn()} />, '/admin/organizations')
    const table = await screen.findByRole('table', { name: 'Trung tâm' })
    assertScreenContracts(container)
    expect(within(table).getByRole('link', { name: 'Trung tâm a' })).toHaveAttribute('href', '/admin/organizations/a')
    expect(within(table).getByText('Hiệu trưởng a')).toBeInTheDocument()
    expect(within(table).getByText('Đình chỉ')).toBeInTheDocument()
    expect(within(table).getByText('Thiếu hiệu trưởng')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Trung tâm' })).getAllByText(/12 thành viên/)).toHaveLength(3)
    expect(screen.getByText('1–3 / 3 trung tâm')).toBeInTheDocument()
  })

  it('says when there is none, and offers a retry after a failure (ST-A-ORGS-EMPTY, -ERROR)', async () => {
    rpc.listOrganizationsPage.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<OrganizationsScreen onCreated={vi.fn()} />, '/admin/organizations')
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Chưa có trung tâm nào.')).toBeInTheDocument()
  })

  it('creates one: checks the name and the e-mail, puts the server refusal on the field, then opens it (ACT-A-ORGS-CREATE, ST-A-ORG-OWNER-VALIDATION)', async () => {
    rpc.listOrganizationsPage.mockResolvedValue({ rows: [org('a')], total: 1 })
    rpc.createOrganization.mockRejectedValueOnce({ code: '22023' }).mockResolvedValue('new-org')
    const onCreated = vi.fn()
    await renderWithRouter(<OrganizationsScreen onCreated={onCreated} />, '/admin/organizations')
    await userEvent.click(await screen.findByRole('button', { name: 'Tạo trung tâm' }))
    const dialog = screen.getByRole('dialog', { name: 'Tạo trung tâm' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }))
    expect(within(dialog).getByText('Nhập tên trung tâm.')).toBeInTheDocument()
    expect(within(dialog).getByText('Nhập một địa chỉ e-mail.')).toBeInTheDocument()
    expect(rpc.createOrganization).not.toHaveBeenCalled()
    await userEvent.type(within(dialog).getByLabelText('Tên trung tâm'), 'Trung tâm Hàn ngữ Sao Mai')
    await userEvent.type(within(dialog).getByLabelText('E-mail của hiệu trưởng'), 'ai@example.com')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }))
    expect(await within(dialog).findByText('Không có tài khoản nào dùng e-mail này.')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('new-org'))
    expect(rpc.createOrganization).toHaveBeenLastCalledWith(expect.anything(), 'Trung tâm Hàn ngữ Sao Mai', 'ai@example.com')
  })
})
