import { expect, test, type Page } from '@playwright/test'

import { expectAligned, expectCentred, expectEqualWidths, expectEvenGaps, expectIconsCentred, expectRowHeightsEqual, expectTextCentred, expectWithinViewport } from './geometry.js'

// The geometry helpers on pages built for the purpose: each must pass on a sound layout and fail on the fault it is
// there to catch, and must leave alone what overflows by design. Without these, a helper that never fails would go unnoticed.

test.skip(({ isMobile }) => !isMobile, 'the pages are built here; the phone project is enough')

async function show(page: Page, body: string) {
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font:16px/1.5 sans-serif}</style>${body}`)
}

test.describe('expectWithinViewport', () => {
  test('accepts what is hidden, clipped away, or scrolls sideways by design', async ({ page }) => {
    await show(
      page,
      `<a href="#x" style="position:absolute;margin:-1px;padding:8px 16px;overflow:hidden;clip-path:inset(50%);white-space:nowrap">Skip to the content</a>
       <div style="display:none;width:900px">not drawn</div>
       <div style="position:absolute;left:-40px;width:30px;height:10px;visibility:hidden">invisible</div>
       <div data-slot="tabs-list" style="display:flex;max-width:100%;overflow-x:auto"><button style="flex:none;width:300px">One</button><button style="flex:none;width:300px">Two</button></div>
       <div class="table" style="overflow-x:auto"><div style="width:900px">a wide table</div></div>
       <div style="position:fixed;inset:auto 0 0 0;height:40px">bottom bar</div>`,
    )
    await expectWithinViewport(page, { scrollers: ['.table'] })
  })

  test('fails on an element that makes the page wider than the screen', async ({ page }) => {
    await show(page, '<div style="display:flex"><button style="flex:none;width:300px">One</button><button style="flex:none;width:300px">Two</button></div>')
    await expect(expectWithinViewport(page)).rejects.toThrow(/reaching past the screen at 360px/)
  })

  test('fails on content cut off by a clipping parent, which scrollWidth does not show', async ({ page }) => {
    await show(page, '<header style="overflow:hidden"><div style="display:flex;width:420px"><h1 style="flex:1;margin:0">Title</h1><button>This card</button></div></header>')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    await expect(expectWithinViewport(page)).rejects.toThrow(/This card.* left=\d+ right=420/)
  })

  test('fails on a sideways scroller nobody declared, and on a fixed element hanging off the edge', async ({ page }) => {
    await show(page, '<div class="table" style="overflow-x:auto"><div style="width:900px">a wide table</div></div>')
    await expect(expectWithinViewport(page)).rejects.toThrow(/a wide table/)
    await show(page, '<button style="position:fixed;right:-20px;bottom:10px;width:56px;height:56px">Add</button>')
    await expect(expectWithinViewport(page)).rejects.toThrow(/Add.* left=324 right=380/)
  })
})

test.describe('rows, edges and centres', () => {
  test('expectRowHeightsEqual: equal controls pass; a shorter one, or one on another line, fails', async ({ page }) => {
    await show(page, '<div id="row" style="display:flex;gap:8px;align-items:center"><button style="height:44px">Back</button><button style="height:44px">Check</button></div>')
    await expectRowHeightsEqual(page.locator('#row button'))
    await show(page, '<div id="row" style="display:flex;gap:8px;align-items:center"><button style="height:44px">Back</button><button style="height:36px">Check</button></div>')
    await expect(expectRowHeightsEqual(page.locator('#row button'))).rejects.toThrow(/heights differ: button "Back": 44 \| button "Check": 36/)
    await show(page, '<div id="row" style="display:flex;gap:8px;align-items:flex-start"><button style="height:44px">Back</button><button style="height:44px;margin-top:6px">Check</button></div>')
    await expect(expectRowHeightsEqual(page.locator('#row button'))).rejects.toThrow(/not on one line/)
  })

  test('expectAligned and expectEqualWidths: a block two pixels in, or narrower, fails', async ({ page }) => {
    await show(page, '<section style="margin:0 16px;height:40px">Summary</section><article style="margin:8px 16px;height:40px">Deck</article>')
    await expectAligned([page.locator('section'), page.locator('article')], 'left')
    await expectAligned([page.locator('section'), page.locator('article')], 'right')
    await expectEqualWidths(page.locator('section, article'))
    await show(page, '<section style="margin:0 16px;height:40px">Summary</section><article style="margin:8px 16px 8px 18px;height:40px">Deck</article>')
    await expect(expectAligned([page.locator('section'), page.locator('article')], 'left')).rejects.toThrow(/left edges differ: section "Summary": 16 \| article "Deck": 18/)
    await expect(expectEqualWidths(page.locator('section, article'))).rejects.toThrow(/widths differ/)
  })

  test('expectIconsCentred and expectCentred: an icon pushed off the middle fails', async ({ page }) => {
    const button = (margin: string) => `<button aria-label="Search" style="display:grid;place-items:center;width:44px;height:44px;padding:0;border:0"><svg width="20" height="20" style="margin:${margin}"></svg></button>`
    await show(page, button('0'))
    await expectIconsCentred(page.getByRole('button'))
    await expectCentred(page.locator('svg'), page.getByRole('button'))
    await show(page, button('0 0 0 6px'))
    await expect(expectIconsCentred(page.getByRole('button'))).rejects.toThrow(/Search.* dx=3 dy=0/)
    await expect(expectCentred(page.locator('svg'), page.getByRole('button'), { axis: 'x' })).rejects.toThrow(/off the horizontal centre/)
    await expectCentred(page.locator('svg'), page.getByRole('button'), { axis: 'y' })
  })

  test('expectTextCentred: a label under uneven padding fails; a label hidden from sight is not measured', async ({ page }) => {
    const button = (padding: string) => `<button style="display:inline-flex;align-items:center;height:44px;padding:${padding};border:0">Review<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">2 cards due</span></button>`
    await show(page, button('0 20px'))
    await expectTextCentred(page.getByRole('button'))
    await show(page, button('12px 20px 0'))
    await expect(expectTextCentred(page.getByRole('button'))).rejects.toThrow(/Review.* dy=6/)
  })

  test('expectEvenGaps: one item set further apart fails', async ({ page }) => {
    const list = (extra: string) => `<ul style="display:grid;gap:12px;margin:0;padding:0;list-style:none"><li style="height:40px">One</li><li style="height:40px">Two</li><li style="height:40px;${extra}">Three</li></ul>`
    await show(page, list(''))
    await expectEvenGaps(page.getByRole('listitem'), 'y')
    await show(page, list('margin-top:4px'))
    await expect(expectEvenGaps(page.getByRole('listitem'), 'y')).rejects.toThrow(/gaps differ: 12, 16/)
  })
})
