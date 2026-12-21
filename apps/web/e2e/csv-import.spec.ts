import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { chooseDeckMenuItem, chooseDeckListAction, openSignedIn, runInFirstProjectOnly, seedCatalogue } from './support.js'

// WBS 5.8, scene 3 of the demo flow: many cards at once from a CSV file, then learn them.
test('import a CSV file into a new deck and open it', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)

  await chooseDeckListAction(page, 'Nhập thẻ')
  await expect(page).toHaveURL(/\/decks\/import$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Nhập thẻ' })).toBeVisible()

  // A spreadsheet export: UTF-8 with a byte order mark, a header row, and one row missing its second word.
  const csv = '﻿word,nghĩa\nharvest,mùa gặt\nmeadow,đồng cỏ\nlonely,\n'
  await page.getByLabel('Tệp CSV').setInputFiles({ name: 'harvest.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') })
  await expect(page.getByText('Đọc được 4 dòng, các cột cách nhau bằng dấu phẩy.')).toBeVisible()

  await page.getByRole('switch', { name: /Dòng đầu là tiêu đề/ }).click()
  // One step at a time (Q2): data, then languages and columns, then the new deck.
  await page.getByRole('button', { name: 'Tiếp', exact: true }).click()
  await page.getByRole('combobox', { name: /Ngôn ngữ từ vựng/ }).click()
  await page.getByRole('option', { name: 'English' }).click()
  await page.getByRole('combobox', { name: /Ngôn ngữ nghĩa/ }).click()
  await page.getByRole('option', { name: 'Vietnamese' }).click()

  // The column names come from the header, the summary counts the skipped row, and the deck is named after the file.
  await expect(page.getByRole('combobox', { name: 'Cột của mặt trước' })).toContainText('word')
  await expect(page.getByRole('combobox', { name: 'Cột của mặt sau' })).toContainText('nghĩa')
  await expect(page.getByText(/2 thẻ sẽ được nhập; bỏ 1 dòng thiếu từ/)).toBeVisible()
  await page.getByRole('button', { name: 'Tiếp', exact: true }).click()
  await expect(page.getByRole('textbox', { name: /Tên bộ thẻ mới/ })).toHaveValue('harvest')
  await page.getByRole('button', { name: 'Nhập', exact: true }).click()

  await expect(page).toHaveURL(/\/decks\/[^/]+$/)
  await expect(page.getByRole('heading', { level: 1, name: 'harvest' })).toBeVisible()
  const cards = page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('listitem')
  await expect(cards).toHaveCount(2)
  await expect(cards.first()).toContainText('harvest')
  await expect(page.getByRole('region', { name: 'Việc cần làm của bộ' }).getByRole('button', { name: /Bắt đầu học/ })).toBeEnabled()

  // The same deck goes back out as a CSV file that imports with the default columns.
  const download = page.waitForEvent('download')
  await chooseDeckMenuItem(page, 'Quản lý bộ thẻ', 'Xuất CSV')
  await page.getByRole('button', { name: 'Xuất', exact: true }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('harvest.csv')
  const stream = await file.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(chunk as Buffer)
  const exported = Buffer.concat(chunks).toString('utf8').split('\r\n')
  expect(exported[0]).toBe('\uFEFFEnglish · Từ,Vietnamese · Từ,English · Phiên âm,English · Ví dụ,Vietnamese · Phiên âm,Vietnamese · Ví dụ')
  expect(exported.slice(1, 3)).toEqual(['harvest,mùa gặt,,,,', 'meadow,đồng cỏ,,,,'])
})

// The same import from an Excel workbook (.xlsx) and from a tab separated file (.tsv).
test('import an Excel workbook and a TSV file', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)

  await chooseDeckListAction(page, 'Nhập thẻ')
  await page.getByLabel('Tệp CSV').setInputFiles(fileURLToPath(new URL('../tests/fixtures/words.xlsx', import.meta.url)))
  await expect(page.getByText('Đọc được 4 dòng từ bảng tính.')).toBeVisible()
  await page.getByRole('switch', { name: /Dòng đầu là tiêu đề/ }).click()
  await page.getByRole('button', { name: 'Tiếp', exact: true }).click()
  await page.getByRole('combobox', { name: /Ngôn ngữ từ vựng/ }).click()
  await page.getByRole('option', { name: 'English' }).click()
  await page.getByRole('combobox', { name: /Ngôn ngữ nghĩa/ }).click()
  await page.getByRole('option', { name: 'Vietnamese' }).click()
  await expect(page.getByText(/3 thẻ sẽ được nhập/)).toBeVisible()
  await page.getByRole('button', { name: 'Tiếp', exact: true }).click()
  await page.getByRole('button', { name: 'Nhập', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'words' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('listitem')).toHaveCount(3)

  // A TSV file: the tab is guessed even for two lines.
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await chooseDeckListAction(page, 'Nhập thẻ')
  await page.getByLabel('Tệp CSV').setInputFiles({ name: 'pairs.tsv', mimeType: 'text/tab-separated-values', buffer: Buffer.from('stream\tsuối\nlake\thồ\n', 'utf8') })
  await expect(page.getByText('Đọc được 2 dòng, các cột cách nhau bằng tab.')).toBeVisible()
})

// The header's description and the stepper line up with the step's card, and no step name is cut, at 360 and 320 px
// (owner, 2026-11-13: both used to sit one back button / one 80px box further in; "Ngôn ngữ và cột" broke).
test('the import header and stepper line up with the card under them', async ({ page }, testInfo) => {
  runInFirstProjectOnly(testInfo)
  await openSignedIn(page, '/decks/import')
  // The wizard needs the language catalogue (without it the page says there are no languages yet).
  await seedCatalogue(page)
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 800 })
    const steps = page.getByRole('list', { name: 'Các bước nhập' })
    await expect(steps.locator('li[aria-current="step"]')).toBeVisible()
    const card = (await page.getByRole('heading', { level: 2, name: 'Dữ liệu' }).locator('xpath=ancestor::*[contains(@class,"rounded")][1]').boundingBox())!
    const description = (await page.getByText('Mỗi lần nhập tạo một bộ thẻ mới').boundingBox())!
    expect(Math.round(description.x)).toBe(Math.round(card.x))
    // The stepper (redesign 2026-11-15: three equal columns, a bar over each) spans the card's width exactly.
    const list = (await steps.boundingBox())!
    expect(Math.abs(list.x - card.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(list.x + list.width - (card.x + card.width))).toBeLessThanOrEqual(1)
    // A label may take two lines ("Ngôn ngữ và cột" at 320 px), never be cut to one with an ellipsis or a third line.
    for (const item of await steps.getByRole('listitem').all()) {
      const label = item.locator('span.line-clamp-2')
      expect(await label.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})
