import { expect, test } from '@playwright/test'

import { mockCuratedLibrary, openSignedIn } from './support.js'

// WBS 8.5: a learner browses the curated decks the admins published, previews one and adds a copy to their own decks.
// The backend is cut here (see support.ts); the library and the clone call are answered by mocks of the REST calls.

test('a learner opens the curated library from the deck list, previews a deck and adds it', async ({ page }) => {
  await openSignedIn(page, '/decks')
  const cloned: unknown[] = []
  await mockCuratedLibrary(page, { cloned })

  await page.getByRole('button', { name: 'Bộ thẻ mẫu' }).click()
  await expect(page).toHaveURL(/\/curated$/)
  const list = page.getByRole('list', { name: 'Bộ thẻ mẫu' })
  await expect(list).toContainText('Korean → Vietnamese')
  await expect(list).toContainText('TOPIK I')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await list.getByRole('link', { name: /Greetings/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Greetings' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Thẻ (2/3)' })).toContainText('xin chào')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.getByRole('button', { name: 'Thêm vào bộ thẻ của tôi' }).click()
  await expect.poll(() => cloned.length).toBe(1)
  expect(cloned[0]).toEqual({ p_id: 'd1' })
  await expect(page).toHaveURL(/\/decks$/)
})

test('a deck you already have asks before it is added again', async ({ page }) => {
  await openSignedIn(page, '/curated')
  const cloned: unknown[] = []
  await mockCuratedLibrary(page, { copies: 1, cloned })
  await page.reload()
  await expect(page.getByRole('list', { name: 'Bộ thẻ mẫu' })).toContainText('Đã thêm')
  await page.getByRole('link', { name: /Greetings/ }).click()
  await page.getByRole('button', { name: 'Thêm vào bộ thẻ của tôi' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Thêm thêm một bản?' })
  await expect(dialog).toBeVisible()
  expect(cloned).toHaveLength(0)
  await dialog.getByRole('button', { name: 'Thêm vào bộ thẻ của tôi' }).click()
  await expect.poll(() => cloned.length).toBe(1)
})
