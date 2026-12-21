import { expect } from '@playwright/test'

import { expectAligned, expectEqualWidths } from './geometry.js'
import { defineVisualScreens } from './visual.js'

// Visual baseline of the settings: the index and the two groups with the most kinds of control (selects, switches,
// checkboxes), which the sections of four features draw with the shared setting row.
// docs/runbooks/visual-regression.md

defineVisualScreens([
  {
    name: 'settings',
    path: '/settings',
    library: true,
    ready: async (page) => {
      await expect(page.getByRole('navigation', { name: 'Tài khoản' }).getByRole('link')).toHaveCount(1)
    },
    geometry: async (page) => {
      const rows = page.getByRole('main').getByRole('link')
      await expectAligned(rows, 'left')
      await expectEqualWidths(rows)
    },
  },
  {
    name: 'settings-practice',
    path: '/settings/practice',
    library: true,
    ready: async (page) => {
      await expect(page.getByRole('combobox', { name: 'Một game Cách chọn thẻ' })).toContainText('Leitner')
      await expect(page.getByRole('button', { name: 'Dấu phẩy ( , )' })).toHaveAttribute('aria-pressed', 'true')
      // The two above are the defaults, which the section also draws while the database is still opening (with "no language
      // yet" under the letter-case heading): wait for the languages of the seeded decks, which only the real read draws.
      await expect(page.getByRole('group', { name: 'Chữ hoa, chữ thường' }).getByRole('switch')).toHaveCount(2)
    },
    geometry: async (page) => {
      // The compact selects end on the card's inner edge, where the full-width select ends too.
      await expectAligned(page.getByRole('region', { name: 'Game' }).getByRole('combobox'), 'right')
    },
  },
  {
    name: 'settings-audio',
    path: '/settings/audio',
    library: true,
    ready: async (page) => {
      await expect(page.getByRole('combobox', { name: 'Tốc độ đọc' })).toContainText('x1')
      await expect(page.getByRole('switch', { name: 'Phát lại từ đầu khi hết bộ thẻ' })).toBeChecked()
    },
    geometry: async (page) => {
      // Switches and compact selects of both cards share one right edge.
      await expectAligned([page.getByRole('switch'), page.getByRole('combobox')], 'right')
    },
  },
])
