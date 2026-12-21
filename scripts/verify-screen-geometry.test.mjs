import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { collectGeometry, nearMisses } from './verify-screen-geometry.mjs'

describe('collectGeometry inline prose runs inside [data-reading-text]', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const measure = async (html) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px/2 sans-serif } * { box-sizing: border-box } p { margin: 0 }</style>${html}`)
    const { groups } = await page.evaluate(collectGeometry)
    await page.close()
    return nearMisses(groups)
  }

  it('skips display:inline spans inside [data-reading-text] prose so wrapped text runs do not trigger near-miss', async () => {
    const spans = `<span style="margin-left: 4px">first-run</span><br><span>second-run</span>`
    assert.deepEqual(await measure(`<p data-reading-text="" style="width: 180px">${spans}</p>`), [])
    const nonProse = await measure(`<p style="width: 180px">${spans}</p>`)
    assert.equal(nonProse.length, 1)
    assert.equal(nonProse[0].edge, 'left')
    assert.equal(nonProse[0].delta, 4)
  })

  it('still flags near-miss on normal non-prose stacked UI siblings', async () => {
    const stack = `<div style="padding: 16px">
      <div style="height: 24px">Heading</div>
      <div style="margin-top: 8px; margin-left: 4px; height: 24px">Offset sibling</div>
    </div>`
    const misses = await measure(stack)
    assert.equal(misses.length, 1)
    assert.equal(misses[0].edge, 'left')
    assert.equal(misses[0].delta, 4)
  })
})
