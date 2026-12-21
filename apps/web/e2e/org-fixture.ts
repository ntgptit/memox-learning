import type { Page } from '@playwright/test'

// The admin organisation RPCs (WBS-EDU-UI-013) answered from memory: a list of three, one organisation with members, classes
// and exams, and the create/transfer/status calls recorded in `calls`.

export const ORG_ID = 'aaaaaaaa-0000-4000-8000-000000000001'
export const NEW_ORG_ID = 'aaaaaaaa-0000-4000-8000-000000000009'

export const ORG_ROWS = [
  {
    id: ORG_ID, name: 'Trung tâm Hàn ngữ Cầu Giấy', status: 'active', created_at: '2026-11-01T00:00:00Z', member_count: 3,
    owners: [{ user_id: 'u-owner', email: 'lan@example.vn', display_name: 'Nguyễn Thị Lan' }], has_active_owner: true,
  },
  {
    id: 'aaaaaaaa-0000-4000-8000-000000000002', name: 'Hangul Academy — cơ sở Thủ Đức, Thành phố Hồ Chí Minh', status: 'active', created_at: '2026-11-02T00:00:00Z', member_count: 6,
    owners: [{ user_id: 'u-banned', email: 'banned@example.vn', display_name: null }], has_active_owner: false,
  },
  {
    id: 'aaaaaaaa-0000-4000-8000-000000000003', name: 'Trung tâm Sejong Đà Nẵng', status: 'suspended', created_at: '2026-11-03T00:00:00Z', member_count: 1,
    owners: [{ user_id: 'u-minh', email: 'minh@example.vn', display_name: 'Trần Minh' }], has_active_owner: true,
  },
]

export const ORG_DETAIL = {
  organization: { id: ORG_ID, name: ORG_ROWS[0]?.name, status: 'active', created_at: '2026-11-01T00:00:00Z', allow_copy_on_leave: false },
  members: [
    { user_id: 'u-owner', display_name: 'Nguyễn Thị Lan', email: 'lan@example.vn', role: 'owner', status: 'active', joined_at: '2026-11-01T00:00:00Z', class_create: true, library_view: true, library_create: true, library_edit: true, library_delete: true },
    { user_id: 'u-ha', display_name: 'Phạm Thu Hà', email: 'ha@example.vn', role: 'teacher', status: 'active', joined_at: '2026-11-02T00:00:00Z', class_create: true, library_view: true, library_create: true, library_edit: false, library_delete: false },
    { user_id: 'u-tung', display_name: null, email: 'tung@example.vn', role: 'teacher', status: 'suspended', joined_at: '2026-11-03T00:00:00Z', class_create: false, library_view: false, library_create: false, library_edit: false, library_delete: false },
  ],
  classes: [
    { id: 'c1', name: 'TOPIK II — sáng thứ bảy', join_code: 'ABCD1234', join_code_enabled: true, archived_at: null, created_at: '2026-11-02T00:00:00Z', student_count: 18, org_id: ORG_ID, org_name: 'x', assignments: [{}, {}] },
  ],
  exams: [{ id: 'e1', code: 'CG-MOCK-01', title: 'Đề thi thử tháng 11', status: 'draft', archived_at: null, updated_at: '2026-11-10T00:00:00Z' }],
}

export interface OrgCalls {
  created: Record<string, unknown>[]
  transferred: Record<string, unknown>[]
  status: Record<string, unknown>[]
}

export async function mockOrganizations(page: Page, rows: Record<string, unknown>[] = ORG_ROWS): Promise<OrgCalls> {
  const calls: OrgCalls = { created: [], transferred: [], status: [] }
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_organizations_list_organizations/, (route) => route.fulfill({ json: rows.map((row) => ({ ...row, total: rows.length })) }))
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_organizations_get_org\b/, (route) => {
    const body = route.request().postDataJSON() as { p_org: string }
    if (body.p_org === ORG_ID || body.p_org === NEW_ORG_ID) return route.fulfill({ json: ORG_DETAIL })
    return route.fulfill({ status: 400, json: { code: '22023', message: 'unknown organization' } })
  })
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_organizations_create_organization_by_email/, (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    if (body.p_owner_email === 'nobody@example.vn') return route.fulfill({ status: 400, json: { code: '22023', message: 'no account with this e-mail' } })
    calls.created.push(body)
    return route.fulfill({ json: NEW_ORG_ID })
  })
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_organizations_transfer_owner_by_email/, (route) => {
    calls.transferred.push(route.request().postDataJSON() as Record<string, unknown>)
    return route.fulfill({ status: 204, body: '' })
  })
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_organizations_set_org_status/, (route) => {
    calls.status.push(route.request().postDataJSON() as Record<string, unknown>)
    return route.fulfill({ status: 204, body: '' })
  })
  return calls
}
