import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'

import { measureClippedBoxes } from './clipped-boxes.mjs'

const { chromium } = createRequire(new URL('../../apps/web/package.json', import.meta.url))('@playwright/test')

const page = (id, html) => `<section id="${id}" class="${id}" style="width: 200px; overflow-x: clip">${html}</section>`
const wide = (text) => `<p style="width: 400px">${text}</p>`

const PAGE = `<meta charset="utf-8"><main data-book="x">
${page('cut', wide('cut text'))}
${page('swiped', `<div style="overflow-x: auto">${wide('table row')}</div>`)}
${page('cut-inside-swiped', `<div style="overflow-x: auto"><div class="inner" style="width: 100px; overflow-x: hidden">${wide('lost cell')}</div></div>`)}
${page('swiped-out-of-page', `<div class="frame" style="width: 300px; overflow-x: auto">${wide('frame too wide')}</div>`)}
${page('unseen', `<span class="sr-only">${wide('for screen readers')}</span>`)}
${page('fits', '<p>fits</p>')}
</main>`

test('content cut by its box is reported; content the reader can swipe to is not', async () => {
  const browser = await chromium.launch()
  try {
    const tab = await browser.newPage()
    await tab.setContent(PAGE)
    assert.deepEqual(await tab.evaluate(measureClippedBoxes), [
      'section.cut > cut text',
      'div.inner > lost cell',
      'section.swiped-out-of-page > frame too wide',
    ])
  } finally {
    await browser.close()
  }
})
