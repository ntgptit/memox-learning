import { expect, test, type Locator, type Page } from '@playwright/test'

import { expectAligned, expectEqualWidths, expectIconsCentred, expectRowHeightsEqual } from './geometry.js'
import { deckPageMenu } from './support.js'
import { VISUAL_DESKTOP } from './visual-env.js'
import { DECK, defineVisualScreens, openVisual, settle, type GeometryContext } from './visual.js'

// Visual baseline of the deck area: the list, a deck's page (summary and card list), its menu and delete confirmation,
// and the two forms. docs/runbooks/visual-regression.md

const deckList = (page: Page) => page.getByRole('list', { name: 'Bộ thẻ' })
const cardList = (page: Page) => page.getByRole('list', { name: 'Thẻ trong bộ' })

async function openDeckMenu(page: Page) {
  await expect(cardList(page).getByRole('button', { name: 'Đọc to: harvest' })).toBeVisible()
  await (await deckPageMenu(page)).click()
}

/**
 * Waits until the open menu or sheet has finished growing in. An item clicked mid-animation is somewhere else on every run:
 * the browser scrolled the page by a different amount to reach it, or the click missed (2026-11-14, 2 in 30 runs).
 */
async function menuOpened(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity).map((animation) => animation.finished)))
}

/**
 * Items laid out in a grid (the deck cards in two columns from a wide screen): the items of one column share their left and
 * right edges, and every item of the list is as wide as the first one of its column.
 */
async function expectColumnsAligned(items: Locator) {
  const boxes = await items.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect()).map(({ x, width }) => ({ left: x, right: x + width })))
  expect(boxes.length).toBeGreaterThan(0)
  const columns = new Map<number, { left: number; right: number }[]>()
  for (const box of boxes) columns.set(Math.round(box.left), [...(columns.get(Math.round(box.left)) ?? []), box])
  for (const [left, members] of columns) {
    for (const member of members) expect(Math.abs(member.right - members[0]!.right), `column at ${left}: right edges differ`).toBeLessThanOrEqual(0.5)
  }
}

/** The actions of the open menu: rows of a bottom sheet on a phone, items of a dropdown from 768px. */
const menuActions = (page: Page, wide: boolean) => (wide ? page.getByRole('menuitem') : page.getByRole('dialog').getByRole('button'))

defineVisualScreens([
  {
    name: 'decks',
    path: '/decks',
    library: true,
    dark: true,
    // The redesigned list, version D (docs/ui-redesign/explorations/deck-list/DECISION.md): Today, chips, deck cards.
    ready: async (page) => {
      await expect(deckList(page).getByRole('listitem')).toHaveCount(4)
      await expect(page.getByRole('region', { name: 'Hôm nay' }).getByRole('heading', { name: /thẻ cần ôn$/ })).toBeVisible()
    },
    geometry: async (page) => {
      await expectRowHeightsEqual(page.getByRole('button', { name: /^(Tìm thẻ|Thêm bộ thẻ|Tuỳ chọn danh sách)$/ }))
      // Today and the library share the page's column; every deck row spans it.
      const blocks = [page.getByRole('region', { name: 'Hôm nay' }), deckList(page)]
      await expectAligned(blocks, 'left')
      await expectAligned(blocks, 'right')
      await expectColumnsAligned(deckList(page).getByRole('listitem'))
      await expectRowHeightsEqual(page.getByRole('group', { name: 'Lọc bộ thẻ' }).getByRole('button'))
    },
  },
  {
    name: 'deck-detail',
    path: `/decks/${DECK.nature}`,
    library: true,
    ready: async (page) => {
      await expect(page.getByRole('heading', { level: 1, name: 'Nature' })).toBeVisible()
      await expect(cardList(page).getByRole('button', { name: 'Đọc to: harvest' })).toBeVisible()
    },
    geometry: async (page) => {
      await expectRowHeightsEqual(page.getByRole('button', { name: /^(Quay lại|Tìm trong bộ thẻ|Quản lý bộ thẻ)$/ }))
      await expectRowHeightsEqual(page.getByRole('group', { name: 'Lọc thẻ' }).getByRole('button'))
      // The two controls of every card row form two columns.
      const speak = cardList(page).getByRole('button', { name: /^Đọc to: / })
      const exclude = cardList(page).getByRole('button', { name: /^Loại khỏi ôn tập: / })
      await expectAligned(speak, 'centreX')
      await expectAligned(exclude, 'centreX')
      await expectIconsCentred(speak)
      await expectIconsCentred(exclude)
      await expectRowHeightsEqual(cardList(page).getByRole('button', { name: /: night$/ }))
    },
  },
  {
    name: 'deck-menu',
    path: `/decks/${DECK.nature}`,
    library: true,
    dark: true,
    ready: async (page) => {
      await openDeckMenu(page)
      // A bottom sheet on the phone, a dropdown menu from 768px: either way the last action is in the document.
      await expect(page.getByRole('menuitem', { name: /^Xoá bộ thẻ/ }).or(page.getByRole('dialog').getByRole('button', { name: /^Xoá bộ thẻ/ }))).toBeVisible()
    },
    geometry: async (page, { wide }: GeometryContext) => {
      if (wide) {
        const actions = menuActions(page, wide)
        await expectAligned(actions, 'left')
        await expectEqualWidths(actions)
        return
      }
      // The sheet: the study modes are tiles of a three-column grid (the ones of a column share their left edge, all are
      // equally wide); management and resets are rows of one width and one left edge. The close button is neither.
      const sheet = page.getByRole('dialog')
      const tiles = sheet.getByRole('region', { name: 'Học theo cách khác' }).getByRole('button')
      const rows = sheet.getByRole('group').getByRole('button')
      await expectEqualWidths(tiles)
      await expectColumnsAligned(tiles)
      expect(await tiles.count(), 'the modes fill a grid').toBeGreaterThan(3)
      await expectAligned(rows, 'left')
      await expectEqualWidths(rows)
    },
  },
  {
    name: 'deck-delete-confirm',
    path: `/decks/${DECK.nature}`,
    library: true,
    dark: true,
    ready: async (page) => {
      await openDeckMenu(page)
      await menuOpened(page)
      await page.getByRole('menuitem', { name: /^Xoá bộ thẻ/ }).or(page.getByRole('dialog').getByRole('button', { name: /^Xoá bộ thẻ/ })).click()
      await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Huỷ' })).toBeVisible()
    },
    geometry: async (page, { wide }: GeometryContext) => {
      const buttons = page.getByRole('alertdialog').getByRole('button')
      // Side by side from 640px, stacked and equally wide below.
      if (wide) await expectRowHeightsEqual(buttons)
      else {
        await expectEqualWidths(buttons)
        await expectAligned(buttons, 'left')
      }
    },
  },
  {
    name: 'deck-new',
    path: '/decks/new',
    library: true,
    dark: true,
    ready: async (page) => {
      await expect(page.getByRole('combobox', { name: 'Mặt trước · từ vựng Ngôn ngữ' })).toContainText('English')
      await expect(page.getByRole('button', { name: 'Tạo bộ thẻ' })).toBeVisible()
    },
    geometry: async (page) => {
      const languages = page.getByRole('combobox', { name: /Ngôn ngữ$/ })
      const names = page.getByRole('textbox', { name: /Tên bộ thẻ$/ })
      // A select and a text field are the same control to the eye: same height, same width.
      await expectEqualWidths(page.getByRole('combobox', { name: 'Mặt trước · từ vựng Ngôn ngữ' }).or(page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' })))
      const [select, field] = [await languages.first().boundingBox(), await names.first().boundingBox()]
      expect(select!.height, 'a select is as tall as a text field').toBe(field!.height)
      // One column at every width (the form is a narrow centred column, explorations/deck-form): each side's language and name
      // are one width, between the same two edges, one under the other.
      await expectAligned([languages, names], 'left')
      await expectAligned([languages, names], 'right')
    },
  },
  {
    // The pages that once widened past a phone with this name (REVIEW-2026-11-11 UI-9): the title and the line under it wrap.
    name: 'deck-detail-unspaced-name',
    path: `/decks/${DECK.unspaced}`,
    library: true,
    noScreenshot: 'geometry only: a long name without a space must wrap inside the screen; the look of the page is recorded by deck-detail',
    ready: async (page) => {
      await expect(page.getByRole('heading', { level: 1, name: 'korean_flashcards_TOPIK_II_100' })).toBeVisible()
    },
  },
  {
    name: 'deck-edit-unspaced-name',
    path: `/decks/${DECK.unspaced}/edit`,
    library: true,
    noScreenshot: 'geometry only: the form names the deck in its header; the look of the form is recorded by deck-new',
    ready: async (page) => {
      await expect(page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' })).toHaveValue('korean_flashcards_TOPIK_II_100')
    },
  },
  {
    name: 'card-new',
    path: `/decks/${DECK.nature}/cards/new`,
    library: true,
    ready: async (page) => {
      await expect(page.getByRole('group', { name: 'Mặt trước · English' }).getByRole('textbox', { name: /Nội dung/ })).toBeFocused()
    },
    geometry: async (page, { wide }: GeometryContext) => {
      // The two sides of a card: stacked on a phone, side by side on a wide screen, always equally wide.
      const sides = page.getByRole('textbox', { name: /Nội dung/ })
      await expectAligned(sides, wide ? 'top' : 'left')
      await expectEqualWidths(sides)
    },
  },
  {
    name: 'search',
    path: '/search?q=re',
    library: true,
    ready: async (page) => {
      // Two cards hold "re"; the matching letters are marked (Lucian #034).
      await expect(page.getByRole('status').filter({ hasText: '2 thẻ' })).toBeVisible()
      await expect(page.locator('mark')).toHaveCount(2)
    },
  },
])

// Q2 (docs/archive/design.md §7, redesigned 2026-11-15): the deck list and a deck's page start at one left edge, so the content does
// not jump sideways while moving deeper. The two forms are the narrow column of the card form (`max-w-xl`, centred in the
// content area, explorations/deck-form): they share one edge with each other and sit centred. Measured at 1280px.
test('the deck list, a deck and its forms share one left edge on a desktop', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== VISUAL_DESKTOP, 'the columns only differ in width on a desktop')
  const columnOf = async (path: string, ready: (page: Page) => Promise<void>) => {
    await page.goto(path)
    await ready(page)
    await settle(page)
    const column = await page.locator('main > *').first().boundingBox()
    const area = await page.locator('main').boundingBox()
    if (column === null || area === null) throw new Error(`no content column on ${path}`)
    return { left: Math.round(column.x), gapStart: Math.round(column.x - area.x), gapEnd: Math.round(area.x + area.width - column.x - column.width) }
  }
  await openVisual(page, { path: '/decks', library: true })
  const list = await columnOf('/decks', (page) => expect(deckList(page).getByRole('listitem')).toHaveCount(4))
  const deck = await columnOf(`/decks/${DECK.nature}`, (page) => expect(page.getByRole('heading', { level: 1, name: 'Nature' })).toBeVisible())
  const edit = await columnOf(`/decks/${DECK.nature}/edit`, (page) => expect(page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' })).toBeVisible())
  const create = await columnOf('/decks/new', (page) => expect(page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' })).toBeVisible())
  expect(deck.left).toBe(list.left)
  expect(create.left).toBe(edit.left)
  // The form column is centred in the content area.
  expect(Math.abs(edit.gapStart - edit.gapEnd)).toBeLessThanOrEqual(1)
})
