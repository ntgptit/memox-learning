import { expect, test, type Locator } from '@playwright/test'

import { localSql, openSignedIn, runInFirstProjectOnly, seedCatalogue, USER_ID } from './support.js'

/** Each row's buttons; `x` is measured from the row's own start (from lg the decks sit in two columns, so rows differ in absolute x). */
async function geometry(rows: Locator) {
  return rows.evaluateAll((items) => items.map((row) => [...row.querySelectorAll('button')].map((button) => {
    const { x, y, width, height } = button.getBoundingClientRect()
    return { x: x - row.getBoundingClientRect().x, y, width, height }
  })))
}

test('today action columns keep their geometry across content, states and viewports', async ({ page }, testInfo) => {
  test.setTimeout(90_000)
  runInFirstProjectOnly(testInfo)
  await openSignedIn(page, '/study/today')
  await seedCatalogue(page)
  for (const [index, name, count] of [[0, 'topik2_vocab', 1893], [1, '감정 표현', 32], [2, '토픽 어휘 연습_Part1_' + 'long_name_'.repeat(20), 123]] as const) {
    const id = `layout-${index}`
    await localSql(page, "INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, is_hidden) VALUES (?, ?, 1, 2, ?, 0)", [id, USER_ID, name])
    const series = `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i < ${count})`
    await localSql(page, `${series} INSERT INTO cards (id, deck_id, created_at, updated_at) SELECT ? || i, ?, '2026-01-01', '2026-01-01' FROM n`, [id, id])
    await localSql(page, `${series} INSERT INTO card_progress (id, box_id, is_excluded) SELECT ? || i, (SELECT id FROM srs_boxes WHERE position = 0), 0 FROM n`, [id])
    for (const side of ['first', 'second']) {
      await localSql(page, `${series} INSERT INTO card_sides (id, card_id, side, text) SELECT ? || i || ?, ? || i, ?, 'word' FROM n`, [id, side, id, side])
    }
  }
  await localSql(page, "UPDATE card_progress SET box_id = (SELECT id FROM srs_boxes WHERE position = 1), last_answered_at = '2020-01-01' WHERE id IN (SELECT id FROM cards WHERE deck_id = 'layout-1')")
  await page.reload()
  const rows = page.getByRole('list', { name: /Bộ thẻ hôm nay|Today's decks/ }).getByRole('listitem')
  await expect(rows).toHaveCount(3)
  // The counts are on the deck's line (said once), the buttons are named by action and deck.
  await expect(rows.first()).toContainText(/1[.,]?893/)
  // An action with nothing to do is off (BUSINESS_RULES §6b, DECISION today): topik2_vocab has only new cards, 감정 표현 has due ones.
  await expect(rows.first().getByRole('button', { name: /^(Ôn tập|Review) — topik2_vocab$/ })).toBeDisabled()
  await expect(rows.first().getByRole('button', { name: /^(Học mới|Learn new) — topik2_vocab$/ })).toBeEnabled()
  await expect(rows.nth(1).getByRole('button', { name: /^(Ôn tập|Review) — 감정 표현$/ })).toBeEnabled()
  for (const locale of ['vi', 'en']) {
    await localSql(page, "INSERT OR REPLACE INTO user_preferences (id, owner_id, key, value) VALUES ('layout-locale', ?, 'ui.locale', ?)", [USER_ID, JSON.stringify(locale)])
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    for (const width of [360, 768, 1024, 1512]) {
      await page.setViewportSize({ width, height: 900 })
      await page.evaluate(() => document.fonts.ready)
      await expect(rows).toHaveCount(3)
      await expect(rows.first().getByRole('button').first()).toBeVisible()
      if (locale === 'vi' && (width === 360 || width === 1512)) {
        await page.screenshot({ path: testInfo.outputPath(`today-${width}.png`), fullPage: true })
      }
      // The real labels fit their buttons (checked before the stress below, whose appended text is longer than any button).
      const overflowingLabels = await rows.evaluateAll((items) => items.flatMap((row) => [...row.querySelectorAll('button')]).filter((button) => button.scrollWidth > button.clientWidth).map((button) => button.textContent))
      expect(overflowingLabels).toEqual([])
      const before = await geometry(rows)
      expect(before).toHaveLength(3)
      // Both actions share the row equally at every width (redesign 2026-11-15: no fixed column widths).
      expect(before[0]![0]!.width).toBeCloseTo(before[0]![1]!.width, 1)
      for (const buttons of before) {
        for (const [column, button] of buttons.entries()) {
          expect(button.x).toBeCloseTo(before[0]![column]!.x, 1)
          expect(button.width).toBeCloseTo(before[0]![column]!.width, 1)
          expect(button.height).toBe(36)
        }
        expect(buttons[0]!.y).toBe(buttons[1]!.y)
      }
      // Stress the real controls: typography, localized labels, icon dimensions and disabled state.
      await rows.evaluateAll((items) => items.forEach((row, index) => {
        row.querySelectorAll('button').forEach((button, column) => {
          button.style.fontWeight = index % 2 ? '700' : '400'
          button.disabled = index % 2 === 0
          button.append(document.createTextNode(` ${column ? 'Learn new' : 'Review'} ${index ? 9999 : 0}`))
          const icon = button.querySelector('svg')
          icon?.setAttribute('width', '48')
          icon?.setAttribute('height', '48')
        })
      }))
      const after = await geometry(rows)
      expect(after).toEqual(before)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
      await page.reload()
      await expect(rows).toHaveCount(3)
    }
  }
})
