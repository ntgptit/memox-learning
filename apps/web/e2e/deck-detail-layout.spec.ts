import { expect, test, type Locator, type Page } from '@playwright/test'

import { USER_ID, createDeckWithCards, deckPageMenu, localSql, openMoreModes, openSignedIn, runInFirstProjectOnly, seedCatalogue } from './support.js'

// The deck page's geometry at phone, tablet and desktop widths (BUSINESS_RULES §6b, DESIGN "Trang bộ thẻ"), measured
// from the DOM rather than judged by eye: the top bar's icons on one line, the summary and the card list on one column,
// the four filter chips on one line that stays on screen down the list, card rows of one width with a hairline between
// them, each dot on its word's line, inline actions inside their row and clear of the word, and no sideways scrolling.

const VIEWPORTS = [
  { width: 360, height: 780 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
] as const

/** Rounding of sub-pixel layout. */
const EPSILON = 1.5

type Box = { x: number; y: number; width: number; height: number }

async function box(locator: Locator): Promise<Box> {
  const measured = await locator.boundingBox()
  if (measured === null) throw new Error('element is not visible')
  return measured
}

function expectClose(actual: number, expected: number, what: string) {
  expect(Math.abs(actual - expected), `${what}: ${actual} vs ${expected}`).toBeLessThanOrEqual(EPSILON)
}

async function boxes(locator: Locator): Promise<Box[]> {
  const count = await locator.count()
  return Promise.all(Array.from({ length: count }, (_, index) => box(locator.nth(index))))
}

/** Rows of one list: same start, width and height, even gaps. */
function expectEvenRows(rows: Box[], what: string) {
  const gap = rows.length > 1 ? rows[1]!.y - (rows[0]!.y + rows[0]!.height) : 0
  for (const [index, row] of rows.entries()) {
    expectClose(row.x, rows[0]!.x, `${what} ${index} start`)
    expectClose(row.width, rows[0]!.width, `${what} ${index} width`)
    if (index > 0) expectClose(row.y - (rows[index - 1]!.y + rows[index - 1]!.height), gap, `${what} gap before ${index}`)
  }
}

async function openDeck(page: Page) {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  // Korean words with long Vietnamese meanings, as in the reference screens; one card in a learning box, one learned.
  await createDeckWithCards(page, 'Section 4: 병원', [
    ['신체', 'Cơ thể (danh từ, chỉ toàn bộ cơ thể của con người hoặc động vật, âm Hán Việt: thân thể; thân: thân thể, thể: hình dạng, bản thể).'],
    ['어디가 아프십니까?', 'Anh đau ở đâu? (câu hỏi nhằm tìm hiểu vị trí cơn đau hoặc vấn đề sức khoẻ).'],
    ['병원', 'bệnh viện'],
  ])
  await localSql(page, "UPDATE card_progress SET box_id = (SELECT id FROM srs_boxes WHERE position = 3) WHERE id IN (SELECT id FROM cards ORDER BY created_at LIMIT 1 OFFSET 1)")
  await localSql(page, "UPDATE card_progress SET box_id = (SELECT id FROM srs_boxes WHERE position = 100) WHERE id IN (SELECT id FROM cards ORDER BY created_at LIMIT 1 OFFSET 2)")
  // The deck's numbers are in the summary's progress (the chips carry none, BUSINESS_RULES §6b): one learned card.
  await expect(page.getByRole('region', { name: 'Việc cần làm của bộ' }).getByRole('img', { name: /^Đã thuộc 1,/ })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('button', { name: /Đã thuộc$/ })).toHaveCount(1)
}

for (const viewport of VIEWPORTS) {
  test(`deck page lines up at ${viewport.width}px`, async ({ page }, testInfo) => {
    runInFirstProjectOnly(testInfo)
    await page.setViewportSize(viewport)
    await openDeck(page)
    await page.evaluate(() => window.scrollTo(0, 0))

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

    // Top bar: Back at the start, search and "⋮" at the end, all on one line, each a 44px target. No Share icon, no preview, no sticky study button.
    const back = await box(page.getByRole('button', { name: 'Quay lại', exact: true }))
    const search = await box(page.getByRole('button', { name: 'Tìm trong bộ thẻ' }))
    const moreButton = await deckPageMenu(page)
    const more = await box(moreButton)
    const more_label = await moreButton.getAttribute('aria-label')
    for (const [name, icon] of [['search', search], ['more', more]] as const) {
      expectClose(icon.y + icon.height / 2, back.y + back.height / 2, `${name} centre line`)
      // Drawn 36px (the official icon button); the touch target is 44px: a press 3px above the drawn box still lands on it.
      expect(icon.width).toBeGreaterThanOrEqual(36)
      const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label') ?? null, { x: icon.x + icon.width / 2, y: icon.y - 3 })
      expect(hit, `${name} touch target`).toBe(name === 'search' ? 'Tìm trong bộ thẻ' : more_label)
      expect(icon.x).toBeGreaterThan(back.x + back.width)
    }
    expect(more.x).toBeGreaterThan(search.x)
    // A phone shows the sync chip only on the tab pages, so the menu button reaches the end of the row: its glyph on the
    // content edge (the button is drawn 8px past it, `-me-2`); from md the chip sits in the sidebar.
    if (viewport.width < 768) {
      await expect(page.locator('[data-status]')).toHaveCount(0)
      expectClose(more.x + more.width, viewport.width - 16 + 8, 'menu button at the end of the row')
    }
    await expect(page.getByRole('button', { name: /Chia sẻ bộ thẻ/ })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Xem trước thẻ' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Học bộ thẻ này' })).toHaveCount(0)

    // Summary: below the title, its one button (a new card, nothing due: New Learning) a 44px target inside it.
    const title = await box(page.getByRole('heading', { level: 1 }))
    const summary = page.getByRole('region', { name: 'Việc cần làm của bộ' })
    const summaryBox = await box(summary)
    expect(summaryBox.y).toBeGreaterThan(title.y + title.height)
    const action = await box(summary.getByRole('button', { name: 'Bắt đầu học · 1' }))
    expect(action.height).toBeGreaterThanOrEqual(44)
    expect(action.x + action.width).toBeLessThanOrEqual(summaryBox.x + summaryBox.width)

    // The cards section is a card of its own below the summary, as wide as it (Lucian: content in cards). Flush with its edges
    // (the list is not boxed any more): the title, then the four chips on one line, then the count of the chosen filter with the order at its end.
    const cardsSection = await box(page.getByRole('region', { name: 'Thẻ', exact: true }))
    expect(cardsSection.y).toBeGreaterThan(summaryBox.y + summaryBox.height)
    expectClose(cardsSection.x, summaryBox.x, 'cards section start')
    expectClose(cardsSection.width, summaryBox.width, 'cards section width')
    const inner = { start: cardsSection.x, end: cardsSection.x + cardsSection.width }
    const cardsTitle = await box(page.getByRole('heading', { level: 2, name: 'Thẻ', exact: true }))
    const order = await box(page.getByRole('button', { name: /^Thứ tự thẻ/ }))
    const count = await box(page.getByRole('region', { name: 'Thẻ', exact: true }).getByText('3 thẻ', { exact: true }))
    expectClose(order.y + order.height / 2, count.y + count.height / 2, 'order on the count line')
    expectClose(cardsTitle.x, inner.start, 'cards title start')
    // The order is a ghost button drawn 8px past the edge (`-me-2`) so its text meets the edge; it stays inside the page's gutter.
    expect(order.x + order.width).toBeLessThanOrEqual(inner.end + 8 + EPSILON)
    const chips = await boxes(page.getByRole('group', { name: 'Lọc thẻ' }).getByRole('button'))
    expect(chips).toHaveLength(4)
    for (const chip of chips) {
      expectClose(chip.y, chips[0]!.y, 'chip line')
      // The official toggle size (owner 2026-11-15: no per-screen heights; DECISION deck-detail §3 #6).
      expect(chip.height).toBeGreaterThanOrEqual(36)
      expect(chip.x).toBeGreaterThanOrEqual(inner.start - EPSILON)
      expect(chip.x + chip.width).toBeLessThanOrEqual(inner.end + EPSILON)
    }
    expect(chips[0]!.y).toBeGreaterThan(cardsTitle.y + cardsTitle.height)
    expect(count.y).toBeGreaterThan(chips[0]!.y + chips[0]!.height)

    // Rows: one width, one after another (a hairline between them, no gap), each as tall as its text.
    const list = page.getByRole('list', { name: 'Thẻ trong bộ' })
    const rows = list.getByRole('listitem')
    const rowBoxes = await boxes(rows)
    expect(rowBoxes).toHaveLength(3)
    expectEvenRows(rowBoxes, 'row')
    expectClose(rowBoxes[1]!.y, rowBoxes[0]!.y + rowBoxes[0]!.height, 'rows touch')
    if (viewport.width < 768) expect(rowBoxes[0]!.height).toBeGreaterThan(rowBoxes[2]!.height)
    // A hairline under each row but the last (the row's own bottom border).
    for (const index of [0, 1, 2]) {
      const width = await rows.nth(index).evaluate((element) => getComputedStyle(element).borderBottomWidth)
      expect(width).toBe(index === 2 ? '0px' : '1px')
    }

    // Inline actions: inside the row, on one line, clear of the word, a 44px hit area, never opening the card. The dot sits on the word's first line.
    for (const index of [0, 1, 2]) {
      const row = rows.nth(index)
      const speak = row.getByRole('button', { name: /^Đọc to:/ })
      const exclude = row.getByRole('button', { name: /^Loại khỏi ôn tập:/ })
      // Hit testing needs the buttons on screen, clear of the sticky chips and the bottom bar.
      await speak.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      const [speakBox, excludeBox, rowBox] = [await box(speak), await box(exclude), await box(row)]
      expectClose(excludeBox.y, speakBox.y, 'inline actions line')
      expect(excludeBox.x).toBeGreaterThan(speakBox.x + speakBox.width)
      expect(excludeBox.x + excludeBox.width).toBeLessThanOrEqual(rowBox.x + rowBox.width)
      const word = row.locator('[lang="en"]').first()
      const wordLine = await word.evaluate((element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        const [first] = range.getClientRects()
        return { right: range.getBoundingClientRect().right, centre: first!.top + first!.height / 2 }
      })
      expect(wordLine.right).toBeLessThanOrEqual(speakBox.x)
      const dot = await box(row.locator('button > span[aria-hidden="true"]').first())
      expectClose(dot.y + dot.height / 2, wordLine.centre, `dot ${index} on the word line`)
      const hit = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label') ?? null,
        { x: excludeBox.x + excludeBox.width / 2, y: excludeBox.y - 3 },
      )
      expect(hit).toMatch(/^Loại khỏi ôn tập:/)
    }

    // Down the list the chips stay at the top of the screen: scrolled past where they sit, they are still on screen at the top
    // (three short rows only scroll that far on a phone).
    // The sticky block is the chips' strip with the stage bar above it.
    const chipRow = page.getByRole('group', { name: 'Lọc thẻ' }).locator('..')
    expect(await chipRow.evaluate((element) => [getComputedStyle(element).position, getComputedStyle(element).top])).toEqual(['sticky', '0px'])
    const chipsAt = await page.evaluate((top) => top + window.scrollY, (await box(chipRow)).y)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    if (await page.evaluate((at) => window.scrollY > at, chipsAt)) expectClose((await box(chipRow)).y, 0, 'chips at the top')

    // Last, as a headless browser has no voice and the app then reports it in a dialog: reading aloud stays on the page.
    await rows.nth(0).getByRole('button', { name: /^Đọc to:/ }).click()
    expect(page.url()).toMatch(/\/decks\/[^/]+$/)
  })
}

test('the "⋮" menu starts with the study modes the summary does not offer, in titled groups', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'a phone shows the bottom sheet')
  // Without the slide-in, the sheet is where it ends up the moment it is visible (as in deck-menu-groups.spec.ts).
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDeck(page)
  await openMoreModes(page)
  const sheet = page.getByRole('dialog', { name: 'Section 4: 병원' })
  await expect(sheet).toBeVisible()
  // The study modes are one titled section of tiles (the deck's official menu); management and resets follow in their own groups.
  const modes = sheet.getByRole('region', { name: 'Học theo cách khác' })
  await expect(sheet.getByRole('group').nth(0)).toHaveAccessibleName('Quản lý')
  await expect(sheet.getByRole('group').nth(1)).toHaveAccessibleName('Đặt lại và xoá')
  // The summary's button learns, so Review is here (nothing is due: switched off).
  await expect(modes.getByRole('button')).toHaveText(['Ôn tập · 0', 'Ôn sớm', 'Kiểm tra · 1', 'Một game', 'Tự phát'])
  await expect(modes.getByRole('button', { name: 'Ôn tập · 0' })).toBeDisabled()
  // Every tile is a 44px target inside the screen width; one card is in a learning box and one is learned, so the four modes work.
  const viewport = page.viewportSize()!
  for (const item of await boxes(modes.getByRole('button'))) {
    expect(item.height).toBeGreaterThanOrEqual(43.5)
    expect(item.x).toBeGreaterThanOrEqual(0)
    expect(item.x + item.width).toBeLessThanOrEqual(viewport.width + 0.5)
  }
  await expect(sheet.getByRole('button', { name: 'Ôn sớm' })).toBeEnabled()
  // Choosing a mode closes the sheet and goes there.
  await sheet.getByRole('button', { name: 'Kiểm tra · 1' }).click()
  await expect(page).toHaveURL(/\/review\?mode=check$/)
})

test('a deck of thousands keeps its summary inside a 360px screen', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'a phone is where the summary is tightest')
  const COUNT = 1893
  await page.setViewportSize({ width: 360, height: 720 })
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  const deck = '55555555-5555-4555-8555-555555555555'
  await localSql(
    page,
    "INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, 'Topik', '', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')",
    [deck, USER_ID],
  )
  const ids = `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${COUNT})`
  const cardId = "printf('66666666-6666-4666-8666-%012d', i)"
  await localSql(page, `${ids} INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) SELECT ${cardId}, ?, ?, printf('2026-01-01T00:%02d:%02dZ', i / 60, i % 60), '2026-01-01T00:00:00.000Z' FROM n`, [USER_ID, deck])
  for (const [side, tag] of [['first', '001'], ['second', '002']] as const) {
    await localSql(
      page,
      `${ids} INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) SELECT printf('77777777-7777-4777-8777-%s%09d', ?, i), ?, ${cardId}, ?, printf('%s %d', ?, i), '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' FROM n`,
      [tag, USER_ID, side, side === 'first' ? 'word' : 'nghĩa'],
    )
  }
  await page.goto(`/decks/${deck}`)
  const summary = page.getByRole('region', { name: 'Việc cần làm của bộ' })
  // The four-digit count sits under the title and above the list; the chips and the summary stay inside the screen.
  const chipStrip = page.getByRole('group', { name: 'Lọc thẻ' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Topik')
  await expect(page.getByText('EN → VI · 1.893 thẻ', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Thẻ', exact: true }).getByText('1.893 thẻ', { exact: true })).toBeVisible()
  const summaryBox = await box(summary)
  expect(summaryBox.x + summaryBox.width).toBeLessThanOrEqual(360 - 16 + EPSILON)
  const stripBox = await box(chipStrip)
  expect(stripBox.x + stripBox.width).toBeLessThanOrEqual(360 - 16 + EPSILON)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('the filter and order stay in the URL through a visit to a card', async ({ page }) => {
  await openDeck(page)
  const chips = page.getByRole('group', { name: 'Lọc thẻ' })
  await chips.getByRole('button', { name: 'Đã thuộc' }).click()
  await expect(page).toHaveURL(/\?filter=learned$/)
  const list = page.getByRole('list', { name: 'Thẻ trong bộ' })
  const rows = list.getByRole('listitem')
  await expect(rows).toHaveCount(1)
  await list.getByRole('button', { name: /^병원/ }).click()
  await expect(page).toHaveURL(/\/cards\/[^/?]+\?filter=learned$/)
  // The URL changes before the card editor is drawn (its route is a lazy chunk): until then the deck page is still on
  // screen, and its own "Quay lại" leads to the deck list. Wait for the editor before going back.
  await expect(page.getByRole('heading', { level: 1, name: 'Sửa thẻ' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page).toHaveURL(/\/decks\/[^/?]+\?filter=learned$/)
  await expect(chips.getByRole('button', { name: 'Đã thuộc' })).toHaveAttribute('aria-pressed', 'true')
  await expect(rows).toHaveCount(1)
  // A reload keeps it too; "Tất cả" clears it from the URL.
  await page.reload()
  await expect(rows).toHaveCount(1)
  await chips.getByRole('button', { name: 'Tất cả' }).click()
  await expect(page).toHaveURL(/\/decks\/[^/?]+$/)
  await expect(rows).toHaveCount(3)
})

test('right-to-left meanings line up at the start of their tile', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'a phone is where a long right-to-left meaning wraps')
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await localSql(page, "INSERT INTO languages (id, code, name, text_direction) VALUES ('3', 'ar', 'Arabic', 'rtl')")
  await createDeckWithCards(page, 'Arabic', [['hospital', 'مستشفى كبير في وسط المدينة يستقبل المرضى طوال الليل والنهار']])
  await localSql(page, 'UPDATE decks SET second_language_id = 3')
  const tile = page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('listitem').first()
  const meaning = tile.locator('[lang="ar"]')
  await expect(meaning).toHaveAttribute('dir', 'rtl')
  const tileBox = await box(tile)
  const meaningBox = await box(meaning)
  expect(meaningBox.x + meaningBox.width).toBeLessThanOrEqual(tileBox.x + tileBox.width)
  expect(await meaning.evaluate((element) => getComputedStyle(element).direction)).toBe('rtl')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('a long deck name without spaces wraps in the page title and the "⋮" sheet', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'the menu is a bottom sheet on a phone')
  await page.setViewportSize({ width: 360, height: 780 })
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  // A file name used as the deck name, as reported (2026-11-14): one "word" far wider than the screen, at the 120 cap.
  const kept = 'korean_flashcards_TOPIK_II_1000_most_common_words_with_examples_and_hanja_'.padEnd(120, 'x')
  await createDeckWithCards(page, kept, [['병원', 'bệnh viện']])
  await expect(page.getByRole('heading', { level: 1, name: kept, exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await (await deckPageMenu(page)).click()
  const sheet = page.getByRole('dialog', { name: kept })
  await expect(sheet).toBeVisible()
  await sheet.evaluate((element) => Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished)))
  const title = sheet.getByRole('heading', { name: kept })
  const sheetBox = await box(sheet)
  const titleBox = await box(title)
  expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(sheetBox.x + sheetBox.width)
  expect(await title.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  // Two lines at most, so the actions start near the top of the sheet.
  const lineHeight = await title.evaluate((element) => Number.parseFloat(getComputedStyle(element).lineHeight))
  expect(titleBox.height).toBeLessThanOrEqual(lineHeight * 2 + EPSILON)
  if (process.env.E2E_SHOTS !== undefined) await page.screenshot({ path: `${process.env.E2E_SHOTS}/long-name-sheet.png` })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
