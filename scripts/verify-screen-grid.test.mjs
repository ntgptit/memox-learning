import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { classifyGrid, collectGridReport } from './verify-screen-grid.mjs'

// M26 26.3: a dialog's scroll body (DialogBody) wraps one field group. Rule 4 (D) compares the gap between the header and the form with the largest gap
// inside the form; the look-through for wrappers asked every part to hold two children, so the one-child scroll body made the form's own gap (24 px to
// the footer) count as "inside" and the dialog failed with 24 apart, 24 inside, though its fields are 12 apart as before the body was added.
describe('collectGridReport rule 4 (D) and wrappers with one child', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const groupsOf = async (inner) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px/1.5 sans-serif } * { box-sizing: border-box } p { margin: 0 }
      .col { display: flex; flex-direction: column }</style>
      <div id="dialog" class="col" style="padding: 24px; gap: 24px"><div class="col" style="gap: 6px"><p>Title</p><p>Description</p></div>${inner}</div>`)
    const { failures } = classifyGrid(await page.evaluate(collectGridReport))
    await page.close()
    return failures.filter((entry) => entry.rule === 'groups').map((entry) => [entry.outer, entry.inner])
  }
  const fields = '<div class="col" style="gap: 12px"><p>Box 1</p><p>Box 2</p><p>Box 3</p></div>'
  const footer = '<div class="col" style="gap: 8px"><p>Done</p><p>Cancel</p></div>'

  it('looks through a scroll body holding one field group, as it looks through the field group itself', async () => {
    assert.deepEqual(await groupsOf(`<form class="col" style="gap: 24px">${fields}${footer}</form>`), [])
    assert.deepEqual(await groupsOf(`<form class="col" style="gap: 24px"><div class="col" style="overflow-y: auto">${fields}</div>${footer}</form>`), [])
  })

  // Review round 1 of 26.3 (N1a): "Dán đáp án cả đề" put its one-child body straight in the dialog; the filter of groups at the dialog asked that part
  // for two children, so the dialog was no longer measured and the 24 apart / 28 inside of main went quiet.
  it('counts a one-child body as a group of the dialog that holds it, through to its children', async () => {
    const wide = '<div class="col" style="gap: 28px"><p>Paste</p><p>Preview</p></div>'
    assert.deepEqual(await groupsOf(`${'<div class="col" style="overflow-y: auto">'}${wide}</div>${footer}`), [[24, 28]])
  })

  // N1b: a body drawn 4 px into the gaps (-my-1 py-1, so a focus ring is not cut) is 20 px from its neighbours by its box and 24 by what it shows.
  it('measures a scroll body by its content box, so padding drawn into the gap does not shrink the gap', async () => {
    const padded = `<div class="col" style="overflow-y: auto; margin: -4px 0; padding: 4px 0">${fields}</div>`
    assert.deepEqual(await groupsOf(`<form class="col" style="gap: 24px">${padded}${footer}</form>`), [])
    assert.deepEqual(await groupsOf(`${padded}${footer}`), [])
    const two = `<div class="col" style="overflow-y: auto; margin: -4px 0; padding: 4px 0; gap: 24px">${fields}${fields}</div>`
    assert.deepEqual(await groupsOf(`<form class="col" style="gap: 24px">${two}${footer}</form>`), [], 'a body of two groups with padding: 24 apart from the footer by what it shows')
  })

  // The whole-site comparison of round 1 (N1): measuring every scroll box by its content box moved a textarea's top by its padding, so a field of a
  // label 8 px over a textarea read 26 px inside and field groups 28 apart failed (/admin/exams/templates). Only padding drawn into the gap counts.
  it('measures a textarea by its border box: its padding is inside the field, not in the gap', async () => {
    const field = '<div class="col" style="gap: 8px"><p>Label</p><textarea style="padding: 18px 16px; margin: 0; height: 104px; overflow-y: auto"></textarea></div>'
    assert.deepEqual(await groupsOf(`<div class="col" style="gap: 28px">${field}${field}</div>`), [])
  })

  // Review round 2 of 26.3 (M4): the look-through starts at a scroll box only. A plain one-child wrapper is measured as before 26.3, so a page of
  // such wrappers (/stats, /study, the exam reviews: 50 rows of the whole-site comparison) does not change its verdict.
  it('does not look through a one-child wrapper that does not scroll', async () => {
    const tight = '<div class="col" style="gap: 24px"><p>Box 1</p><p>Box 2</p></div>'
    assert.deepEqual(await groupsOf(`<div class="col">${tight}</div>${footer}`), [])
    assert.deepEqual(await groupsOf(`<div class="col" style="overflow-y: auto">${tight}</div>${footer}`), [[24, 24]], 'the same wrapper as a scroll box is looked through')
  })

  it('still fails groups spaced like their parts behind a one-child wrapper', async () => {
    const tight = '<div class="col" style="gap: 24px"><p>Box 1</p><p>Box 2</p></div>'
    const found = await groupsOf(`<form class="col" style="gap: 24px"><div class="col">${tight}</div>${footer}</form>`)
    assert.ok(found.length >= 1 && found.every(([outer, inner]) => outer === 24 && inner === 24), `24 apart, 24 inside at the form and the dialog: ${JSON.stringify(found)}`)
  })

  it('fails side-by-side multi-column grid Bento cards whose tops align but bottoms differ, and passes when stretched equal', async () => {
    const measure = async (stretch) => {
      const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
      await page.setContent(`<style>body { margin: 0; font: 16px/1.5 sans-serif } * { box-sizing: border-box } h2 { margin: 0; height: 32px }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; padding: 32px }
        .cell { display: flex; flex-direction: column }
        section { display: flex; flex-direction: column; gap: 16px; ${stretch ? 'height: 100%' : ''} }
        .card { background: #fff; border: 1px solid #ddd; border-radius: 24px; padding: 16px; ${stretch ? 'flex: 1' : ''} }</style>
        <div class="grid">
          <div class="cell"><section><h2>Left</h2><div class="card" style="min-height: 160px">Short card</div></section></div>
          <div class="cell"><section><h2>Right</h2><div class="card" style="min-height: 224px">Tall card</div></section></div>
        </div>`)
      const { failures } = classifyGrid(await page.evaluate(collectGridReport))
      await page.close()
      return failures.filter((entry) => entry.rule === 'card-row-bottom')
    }
    const uneven = await measure(false)
    assert.equal(uneven.length, 1)
    assert.equal(uneven[0].delta, 64)
    assert.deepEqual(await measure(true), [])
  })

  it('skips stack-left for display:inline runs inside [data-reading-text] prose while still flagging normal UI blocks', async () => {
    const stackLeftOf = async (html) => {
      const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
      await page.setContent(`<style>body { margin: 0; font: 16px/2 sans-serif } * { box-sizing: border-box } p { margin: 0 }</style>${html}`)
      const { failures } = classifyGrid(await page.evaluate(collectGridReport))
      await page.close()
      return failures.filter((entry) => entry.rule === 'stack-left')
    }
    const spans = `<span style="margin-left: 4px">first-run</span><br><span>second-run</span>`
    assert.deepEqual(await stackLeftOf(`<p data-reading-text="" style="width: 180px">${spans}</p>`), [])
    const nonProse = await stackLeftOf(`<p style="width: 180px">${spans}</p>`)
    assert.equal(nonProse.length, 1)
    assert.equal(nonProse[0].delta, 4)
    const uiBlocks = `<div style="padding: 16px">
      <div style="height: 24px">Heading</div>
      <div style="margin-top: 8px; margin-left: 4px; height: 24px">Offset block</div>
    </div>`
    const found = await stackLeftOf(uiBlocks)
    assert.equal(found.length, 1)
    assert.equal(found[0].delta, 4)
  })
  // TOPIK recipe round 2: a chart keeps its data table for screen readers in a 1 px box clipped by clip-path (Tailwind sr-only, margin -1px). The text
  // inside overflows that box, so it passed shown() and was compared with the visible title 1 px to its right (B ink-left), though no one sees it.
  it('does not measure text clipped away for screen readers, and still measures the same text when it is visible', async () => {
    const inkLeftOf = async (hidden) => {
      const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
      const srOnly = 'position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap'
      await page.setContent(`<style>body { margin: 0; font: 16px/1.5 sans-serif } * { box-sizing: border-box } p { margin: 0 }</style>
        <figure style="margin: 8px; padding: 16px; border: 1px solid #000; display: flex; flex-direction: column; gap: 16px"><p>Chart title</p><div style="height: 40px"></div>
        <div style="${hidden ? srOnly : 'margin-left: -1px'}"><table><caption style="text-align: left">Chart data</caption><tr><td>1</td></tr><tr><td>2</td></tr></table></div><p>Source note</p></figure>`)
      const { failures } = classifyGrid(await page.evaluate(collectGridReport))
      await page.close()
      return failures.filter((entry) => entry.rule === 'ink-left')
    }
    assert.deepEqual(await inkLeftOf(true), [])
    assert.ok((await inkLeftOf(false)).some((entry) => entry.text === 'Source note' && entry.delta === 1))
  })
})
