import { expect, type Page } from '@playwright/test'

import { expectAligned } from './geometry.js'
import { USER_ID } from './support.js'
import { defineVisualScreens } from './visual.js'

// Visual baseline of the statistics (layout chosen 2026-11-13, BUSINESS_RULES §5) and of the study streak calendar.
// docs/runbooks/visual-regression.md

const STAMP = '2026-01-01T00:00:00.000Z'

/**
 * Days of study around VISUAL_NOW (Thu 15 Jan 2026 in Asia/Ho_Chi_Minh), one language pair (the seeded English – Vietnamese):
 * four days in a row up to today (a streak of 4), two earlier days in the same 7 days, a quieter week before (the change
 * against it is positive) and a few months back for the year. [day, right, wrong, right on review, wrong on review, minutes, cards learned]
 */
const DAYS: readonly (readonly [string, number, number, number, number, number, number])[] = [
  ['2026-01-15', 6, 1, 12, 1, 14, 2],
  ['2026-01-14', 4, 0, 20, 3, 22, 3],
  ['2026-01-13', 2, 1, 9, 0, 9, 1],
  ['2026-01-12', 5, 2, 14, 2, 17, 2],
  ['2026-01-10', 3, 0, 4, 1, 6, 0],
  ['2026-01-09', 0, 0, 7, 0, 5, 0],
  ['2026-01-06', 4, 1, 6, 1, 10, 1],
  ['2026-01-03', 2, 0, 5, 0, 6, 0],
  ['2025-12-20', 8, 2, 30, 4, 35, 4],
  ['2025-12-05', 6, 1, 18, 2, 24, 2],
  ['2025-11-11', 5, 2, 12, 1, 18, 1],
  ['2025-10-02', 9, 3, 6, 0, 20, 3],
]

/** Writes the study days on the local database; the screens read them live and redraw. Needs seedCatalogue. */
async function seedStudyDays(page: Page): Promise<void> {
  const statements: [string, unknown[]][] = []
  for (const [index, [day, right, wrong, rightRepeat, wrongRepeat, minutes, learned]] of DAYS.entries()) {
    const n = String(index).padStart(4, '0')
    const dayId = `00000000-0000-4000-8000-0000005d${n}`
    const pairId = `00000000-0000-4000-8000-0000005e${n}`
    const learningMs = Math.round(minutes * 0.4) * 60_000
    const repeatingMs = (minutes - Math.round(minutes * 0.4)) * 60_000
    statements.push(['INSERT INTO study_days (id, owner_id, day, device_id, total_ms, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [dayId, USER_ID, day, 'visual', minutes * 60_000, STAMP, STAMP]])
    statements.push([
      'INSERT INTO study_day_pair_stats (id, owner_id, study_day_id, lower_language_id, higher_language_id, right_count, wrong_count, right_repeat_count, wrong_repeat_count, learning_ms, repeating_ms, created_at, updated_at) VALUES (?, ?, ?, 1, 2, ?, ?, ?, ?, ?, ?, ?, ?)',
      [pairId, USER_ID, dayId, right, wrong, rightRepeat, wrongRepeat, learningMs, repeatingMs, STAMP, STAMP],
    ])
    for (let card = 0; card < learned; card += 1) {
      statements.push([
        "INSERT INTO study_day_cards (id, owner_id, pair_stat_id, card_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'learned', ?, ?)",
        [`00000000-0000-4000-8000-0000005f${n.slice(1)}${card}`, USER_ID, pairId, `00000000-0000-4000-8000-0000000c${String(card).padStart(4, '0')}`, STAMP, STAMP],
      ])
    }
  }
  await page.waitForFunction(() => window.__studybloomE2E !== undefined)
  await page.evaluate(async (list) => {
    for (const [statement, values] of list) await window.__studybloomE2E!.execute(statement, values)
  }, statements)
}

const summary = (page: Page) => page.getByRole('region', { name: /qua · / })

async function expectStatsBlocksAligned(page: Page) {
  const blocks = [summary(page), page.getByRole('region', { name: /^Theo (ngày|tháng)$/ })]
  await expectAligned(blocks, 'left')
  await expectAligned(blocks, 'right')
}

defineVisualScreens([
  {
    name: 'stats',
    path: '/stats',
    library: true,
    dark: true,
    ready: async (page) => {
      await seedStudyDays(page)
      await expect(summary(page)).toHaveAccessibleName('7 ngày qua · câu trả lời')
      await expect(page.getByRole('figure', { name: 'Câu trả lời theo ngày' }).getByRole('button')).toHaveCount(7)
      await expect(page.getByRole('table')).toBeVisible()
    },
    geometry: expectStatsBlocksAligned,
  },
  {
    name: 'stats-year',
    path: '/stats',
    library: true,
    dark: true,
    ready: async (page) => {
      await seedStudyDays(page)
      await page.getByRole('button', { name: '1 năm' }).click()
      await page.getByRole('button', { name: 'Phút' }).click()
      await expect(page.getByRole('figure', { name: 'Phút học theo tháng' }).getByRole('button')).toHaveCount(12)
    },
    geometry: expectStatsBlocksAligned,
  },
  {
    name: 'streak',
    path: '/study/streak',
    library: true,
    dark: true,
    ready: async (page) => {
      await seedStudyDays(page)
      await expect(page.getByRole('heading', { level: 1, name: 'Chuỗi ngày học' })).toBeVisible()
      await expect(page.getByText('Chuỗi hiện tại', { exact: true }).locator('..')).toContainText('4')
    },
  },
])
