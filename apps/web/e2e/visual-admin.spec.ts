import { expect } from '@playwright/test'

import { expectAligned, expectEqualWidths, expectEvenGaps } from './geometry.js'
import { mockDashboard, mockExamBuilder, mockUsers, userRow } from './support.js'
import { defineVisualScreens } from './visual.js'

// Visual baseline of the admin site: its dashboard (the admin shell, the queue, the learners card), a list page (users) and
// the exam list.
// docs/runbooks/visual-regression.md

defineVisualScreens([
  {
    name: 'admin-dashboard',
    path: '/admin',
    admin: true,
    mocks: mockDashboard,
    ready: async (page) => {
      await expect(page.getByRole('figure', { name: 'Người học hoạt động mỗi ngày' })).toBeVisible()
      await expect(page.getByRole('region', { name: 'Cần xử lý' }).getByRole('link')).toHaveCount(3)
    },
    geometry: async (page, { wide }) => {
      // The queue's rows stack with even gaps, left-aligned and as wide as each other; the queue and the learners card share a
      // top edge from 768px and stack, left-aligned, below it.
      const queue = page.getByRole('region', { name: 'Cần xử lý' })
      const rows = queue.getByRole('link')
      await expectEqualWidths(rows)
      await expectAligned(rows, 'left')
      await expectEvenGaps(rows, 'y')
      await expectAligned([queue, page.getByRole('region', { name: 'Người học hoạt động (7 ngày)' })], wide ? 'top' : 'left')
    },
  },
  {
    name: 'admin-users',
    path: '/admin/users',
    admin: true,
    mocks: (page) => mockUsers(page, [userRow({ roles: ['editor'] }), userRow({ id: 'u3', email: 'a-very-long-address-without-breaks@example.com', status: 'deactivated' })]),
    ready: async (page) => {
      await expect(page.getByText('learner@example.com')).toBeVisible()
    },
  },
  {
    name: 'admin-exams',
    path: '/admin/exams',
    admin: true,
    mocks: async (page) => {
      await mockExamBuilder(page)
    },
    ready: async (page) => {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main [data-slot="card"]').first()).toBeVisible()
    },
  },
])
