import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'

import { MIN_TEXT_CONTRAST, measureTextContrast } from './text-contrast-checks.mjs'

const { chromium } = createRequire(new URL('../../apps/web/package.json', import.meta.url))('@playwright/test')

const block = (id, html) => `<div data-block="${id}">${html}</div>`
const PAGE = `<meta charset="utf-8"><style>
  body { background: #fff; color: #222 } .dark body { background: #1c1a17; color: #f4f1ec }
  p, th { transition: color 1s }
  .card { background: #825c47; color: #fff } .muted { color: #5f5a54 }
  .head { background: #e5e4f0 } .pale { color: #fff0ad }
  .brush { position: relative; color: #fff } .brush > svg { position: absolute; inset: 0; z-index: -1 }
  .light-only { color: #222 }
</style><main data-page-id="p1">
${block('good', '<p>plain</p>')}
${block('muted-on-card', '<div class="card"><b>title</b><p class="muted">translation</p></div>')}
${block('pale-on-head', '<div class="head"><b class="pale">mark</b></div>')}
${block('faded', '<div style="opacity: 0.2"><p>almost gone</p></div>')}
${block('on-a-drawing', '<div class="brush"><svg></svg><span>label</span></div>')}
${block('on-a-picture', '<div style="position: relative; width: 90px"><img alt="" style="display: block; width: 90px; height: 40px"><b style="position: absolute; left: 30px; top: 10px; color: #fff">label</b></div>')}
${block('sign', '<i style="color: transparent">→</i>')}
${block('off', '<button disabled style="color: #ddd">Check</button><span class="sr-only" style="color: #fff">hidden</span>')}
${block('dark-only', '<p class="light-only">kept its light ink</p>')}
</main>`

test('text that sinks into its background is reported per theme, drawings and disabled controls are not judged', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.setContent(PAGE)
    const { count, errors } = await page.evaluate(measureTextContrast, { min: MIN_TEXT_CONTRAST })
    const found = errors.map((e) => `${e.split(' ')[0]} ${e.includes('nền tối') ? 'dark' : 'light'}`).sort()
    assert.deepEqual(found, ['dark-only dark', 'faded dark', 'faded light', 'muted-on-card dark', 'muted-on-card light', 'pale-on-head dark', 'pale-on-head light'])
    assert.equal(count, 12)
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), false)
  } finally {
    await browser.close()
  }
})
