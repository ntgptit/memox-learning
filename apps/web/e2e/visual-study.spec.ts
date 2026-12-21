import { expect, type Page } from '@playwright/test'

import { expectAligned, expectEqualWidths, expectIconsCentred, expectRowHeightsEqual } from './geometry.js'
import { currentReviewPage } from './support.js'
import { DECK, defineVisualScreens } from './visual.js'

// Visual baseline of what a learner studies from: the home page, today's decks and a study game (the shared game shell).
// docs/runbooks/visual-regression.md

const today = (page: Page) => page.getByRole('list', { name: 'Bộ thẻ hôm nay' })

defineVisualScreens([
  {
    name: 'home',
    path: '/study',
    library: true,
    ready: async (page) => {
      await expect(page.getByRole('region', { name: /^Đến hạn ôn 2 thẻ/ }).getByRole('link', { name: 'Ôn tập ngay' })).toBeVisible()
      await expect(page.getByRole('list', { name: 'Tất cả' }).getByRole('link')).toHaveCount(4)
    },
    geometry: async (page) => {
      const tiles = page.getByRole('list', { name: 'Tất cả' }).getByRole('link')
      await expectEqualWidths(tiles)
      // The first two tiles always share a row (two columns on a phone, more on a wide screen).
      await expectRowHeightsEqual(page.getByRole('list', { name: 'Tất cả' }).getByRole('link', { name: /^(Học mới|Bộ thẻ mẫu) / }))
      const blocks = [page.getByRole('region', { name: /^Đến hạn ôn 2 thẻ/ }), page.getByRole('list', { name: 'Tất cả' })]
      await expectAligned(blocks, 'left')
      await expectAligned(blocks, 'right')
    },
  },
  {
    name: 'today',
    path: '/study/today',
    library: true,
    ready: async (page) => {
      await expect(today(page).getByRole('listitem')).toHaveCount(2)
    },
    geometry: async (page) => {
      const learn = today(page).getByRole('button', { name: /^Học mới — / })
      const review = today(page).getByRole('button', { name: /^Ôn tập — / })
      // Every action is the same width, whatever its count or state (from md the decks sit in two columns, so the
      // buttons are no longer one column across the page).
      await expectEqualWidths(learn)
      await expectEqualWidths(review)
      await expectRowHeightsEqual(today(page).getByRole('listitem').first().getByRole('button'))
    },
  },
  {
    name: 'game-review',
    path: `/decks/${DECK.nature}/learn`,
    library: true,
    dark: true,
    ready: async (page) => {
      await expect(page.getByRole('heading', { level: 1, name: 'Xem lại' })).toBeVisible()
      await expect(currentReviewPage(page).getByText('researcher', { exact: true })).toBeVisible()
    },
    geometry: async (page) => {
      // A study screen is exactly one screen tall: the game fills it and the page does not scroll.
      expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight), 'the study screen scrolls').toBeLessThanOrEqual(0)
      await expectIconsCentred(page.getByRole('button', { name: /^(Thoát phiên học|Cỡ chữ thẻ|Tuỳ chọn)$/ }))
      // The progress row spans the cards: the bar starts at their start edge, the percentage ends at their end edge.
      const edges = await page.evaluate(() => {
        const bar = document.querySelector('[role="progressbar"]')!.getBoundingClientRect()
        const percent = document.querySelector('[role="progressbar"]')!.nextElementSibling!.getBoundingClientRect()
        const card = document.querySelector('[aria-label="Xem lại thẻ"]')!.getBoundingClientRect()
        return { start: Math.abs(bar.left - card.left), end: Math.abs(percent.right - card.right) }
      })
      expect(edges.start, 'the progress bar starts where the cards start').toBeLessThanOrEqual(1)
      expect(edges.end, 'the percentage ends where the cards end').toBeLessThanOrEqual(1)
    },
  },
  {
    name: 'review-chooser',
    path: `/decks/${DECK.business}/review`,
    library: true,
    ready: async (page) => {
      // Asked before each round; the game played last time is marked and focused.
      await expect(page.getByRole('button', { name: /^Nhớ lại/ })).toBeFocused()
    },
  },
])
