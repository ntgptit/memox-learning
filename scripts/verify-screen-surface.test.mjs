import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { classifySurfaces, collectSurfaces, INDICATOR_MIN, SURFACE_BLOCKING, SURFACE_DELTA_E_MIN, SURFACE_MIN, surfaceFailures, surfaceWarnings } from './verify-screen-surface.mjs'

describe('invisible surface rule', () => {
  const samples = [
    { check: 'surface', slot: 'progress-track', part: 'next/bar', ratio: 1, fg: '#f7f5ff', bg: '#f7f5ff', edge: 0, hasEdge: false },
    { check: 'surface', slot: 'input', part: '', ratio: 1, fg: '#ffffff', bg: '#ffffff', edge: 1.4, hasEdge: true },
    { check: 'surface', slot: 'badge', part: '', ratio: 1.3, fg: '#efebff', bg: '#ffffff', edge: 0, hasEdge: false },
    { check: 'indicator', slot: 'progress-indicator', part: '', ratio: 2.3, fg: '#6b52f0', bg: '#2f2a52' },
    { check: 'focus-ring', slot: 'button', part: '', ratio: 4.5, fg: '#5b3fe4', bg: '#ffffff' },
  ]

  it('keeps a surface under 1.1:1 with no edge and an indicator under 3:1, lowest first; an edged field and clear parts pass', () => {
    assert.deepEqual(classifySurfaces(samples).map((sample) => sample.slot), ['progress-track', 'progress-indicator'])
    assert.deepEqual(classifySurfaces([]), [])
    assert.deepEqual(classifySurfaces(undefined), [], 'an overflow-only row measures nothing')
  })

  it('lets a fill under 1.1:1 pass when its hue differs enough (ΔEok 5 or more), not when it is a near-copy of the surface', () => {
    const chip = (deltaE) => ({ check: 'surface', slot: 'badge', part: '', ratio: 1.05, deltaE, fg: '#ffd9c2', bg: '#f7f5ff', edge: 0, hasEdge: false })
    assert.deepEqual(classifySurfaces([chip(5.5)]), [])
    assert.equal(classifySurfaces([chip(3.6)]).length, 1)
  })

  it('blocks at the thresholds the Lead fixed (2026-12-11): 1.1:1 or ΔEok 5 for a surface, 3:1 for an indicator, field edge and focus ring', () => {
    assert.equal(SURFACE_BLOCKING, true)
    assert.deepEqual([SURFACE_MIN, SURFACE_DELTA_E_MIN, INDICATOR_MIN], [1.1, 5, 3])
    assert.equal(surfaceFailures({ surfaceSamples: samples }).length, 2, 'the default fails the row')
    assert.deepEqual(surfaceWarnings({ surfaceSamples: samples }), [])
  })

  it('warns while not blocking and fails once blocking, naming the check, the slot, the part and the colours', () => {
    const row = { surfaceSamples: samples }
    assert.deepEqual(surfaceFailures(row, false), [])
    assert.deepEqual(surfaceWarnings(row, false), [
      'invisible surface: 1 surface sample(s) under 1.1:1 and ΔEok 5 with no edge: surface progress-track in next/bar 1:1 (#f7f5ff on #f7f5ff)',
      'invisible surface: 1 indicator sample(s) under 3:1 (WCAG 1.4.11): indicator progress-indicator 2.3:1 (#6b52f0 on #2f2a52)',
    ])
    assert.equal(surfaceFailures(row, true).length, 2)
    assert.deepEqual(surfaceWarnings(row, true), [])
  })
})

describe('collectSurfaces in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const samplesIn = async (html) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<body style="margin:0;background:#fff">${html}</body>`)
    const { samples } = await page.evaluate(collectSurfaces, {})
    await page.close()
    return samples
  }
  const track = (trackColor) => `<div data-slot="progress-track" style="height:12px;width:200px;background:${trackColor}"><div data-slot="progress-indicator" style="height:100%;width:2%;background:#5b3fe4"></div></div>`

  it('finds the hero case: a muted track on a muted band, 1:1, through the band and the page', async () => {
    const samples = await samplesIn(`<section data-part="next" style="background:#f7f5ff;padding:16px">${track('#f7f5ff')}</section>`)
    const surface = samples.find((sample) => sample.check === 'surface')
    assert.deepEqual({ ratio: surface.ratio, part: surface.part, bg: surface.bg, hasEdge: surface.hasEdge }, { ratio: 1, part: 'next', bg: '#f7f5ff', hasEdge: false })
    assert.equal(classifySurfaces(samples)[0].slot, 'progress-track')
  })

  it('composites a translucent parent over the opaque one below it, and reads any CSS colour (oklch) as painted', async () => {
    const samples = await samplesIn(`<div style="background:#000"><div style="background:rgb(255 255 255 / 0.5)">${track('oklch(0.8 0 0)')}</div></div>`)
    const surface = samples.find((sample) => sample.check === 'surface')
    assert.equal(surface.bg, '#808080')
    assert.ok(surface.fg !== '#000000' && surface.ratio > 1.5 && surface.ratio < 3, `${surface.fg} ${surface.ratio}`)
  })

  it('measures the hue distance of a fill in OKLab (ΔEok ×100)', async () => {
    const samples = await samplesIn(`<section style="background:#f7f5ff">${track('#ffede3')}</section><section style="background:#f7f5ff">${track('#ff9966')}</section>`)
    const [pale, deep] = samples.filter((sample) => sample.check === 'surface')
    assert.ok(pale.deltaE > 3 && pale.deltaE < 4, `${pale.deltaE}`)
    assert.ok(deep.deltaE > 15, `${deep.deltaE}`)
  })

  it('measures the filled part against its track', async () => {
    const samples = await samplesIn(track('#e3dff0'))
    const indicator = samples.find((sample) => sample.check === 'indicator')
    assert.equal(indicator.bg, '#e3dff0')
    assert.ok(indicator.ratio > 3, `${indicator.ratio}`)
  })

  it('measures the edge of an ebook write area, which is a plain textarea outside the shadcn slots', async () => {
    const area = (border) => `<textarea data-ebook-write="default" style="background:transparent;border:1px solid ${border}"></textarea>`
    const faint = await samplesIn(area('#ece6dc'))
    assert.equal(faint.find((sample) => sample.check === 'field-edge').ratio < 3, true)
    const clear = await samplesIn(area('#8c8378'))
    assert.equal(clear.find((sample) => sample.check === 'field-edge').ratio >= 3, true)
  })

  it('counts a field by its border when its fill is the page colour, and its focus ring against the parent', async () => {
    const field = (border) => `<input data-slot="input" style="background:#fff;border:1px solid ${border};outline:none" onfocus="this.style.boxShadow='0 0 0 3px #5b3fe4'" onblur="this.style.boxShadow='none'">`
    const faint = await samplesIn(field('#f6f5fa'))
    assert.equal(faint.find((sample) => sample.check === 'field-edge').ratio < 3, true)
    const clear = await samplesIn(field('#8a85a8'))
    assert.equal(clear.find((sample) => sample.check === 'field-edge').ratio >= 3, true)
    const ring = clear.find((sample) => sample.check === 'focus-ring')
    assert.equal(ring.fg, '#5b3fe4')
    assert.ok(ring.ratio > 3)
  })

  it('skips what it cannot measure: a gradient behind, a hidden or inert control', async () => {
    const samples = await samplesIn(`<div style="background-image:linear-gradient(#fff,#000)">${track('#eee')}</div><div inert>${track('#fff')}</div><div hidden>${track('#fff')}</div>`)
    assert.deepEqual(samples, [])
  })
})

describe('the focus ring of a control inside an input group', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  it('is read on the group, which draws it', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>[data-slot=input-group]:has(:focus-visible){box-shadow:0 0 0 3px #5b3fe4}</style><body style="margin:0;background:#fff"><div data-slot="input-group" style="border:1px solid #8e8aa8"><input data-slot="input-group-control" style="border:0;outline:none"></div></body>`)
    const { samples } = await page.evaluate(collectSurfaces, {})
    await page.close()
    const ring = samples.find((sample) => sample.check === 'focus-ring')
    assert.equal(ring.fg, '#5b3fe4')
  })
})

describe('the focus ring of the control that already has focus', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  it('is read with keyboard focus, not the pointer focus a dialog gives its first control when a click opens it', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>button{outline:none}button:focus-visible{box-shadow:0 0 0 3px #5b3fe4}</style><body style="margin:0;background:#fff"><button data-slot="button">Huỷ</button></body>`)
    await page.click('button')
    const { samples } = await page.evaluate(collectSurfaces, {})
    const active = await page.evaluate(() => document.activeElement?.tagName)
    await page.close()
    const ring = samples.find((sample) => sample.check === 'focus-ring')
    assert.equal(ring.fg, '#5b3fe4')
    assert.equal(active, 'BUTTON')
  })
})

describe('what the field edge and the focus ring are read on', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const samplesOf = async (html) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>:focus-visible{outline:2px solid #5b3fe4;outline-offset:2px}</style><body style="margin:0;background:#fff">${html}</body>`)
    const { samples } = await page.evaluate(collectSurfaces, {})
    await page.close()
    return samples
  }

  it('reads a button inside an input group on the button, not on the group', async () => {
    const samples = await samplesOf('<div data-slot="input-group" style="border:1px solid #8e8aa8"><input data-slot="input-group-control" style="border:0"><button data-slot="button">x</button></div>')
    const ring = samples.find((sample) => sample.check === 'focus-ring' && sample.slot === 'button')
    assert.equal(ring.fg, '#5b3fe4')
  })

  it('measures the edge of a radio dot only, not of an answer tile named by its text', async () => {
    const samples = await samplesOf('<button role="radio" data-slot="radio-group-item" data-variant="choice" style="border:1px solid #ece9f4;background:#fff">Đáp án</button>')
    assert.equal(samples.filter((sample) => sample.check === 'field-edge').length, 0)
  })
})

describe('the background of a focus ring', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  it('is what is painted under the ring: a menu button laid over a light cover on a dark page reads the cover', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>:focus-visible{outline:2px solid #5b3fe4;outline-offset:2px}</style>
      <body style="margin:0;background:#121024"><div style="position:relative;width:200px;height:200px;margin:20px">
        <div style="position:absolute;inset:0;background:#ffffff"></div>
        <div style="position:absolute;top:40px;right:40px"><button style="border:0;background:transparent">⋯</button></div>
      </div></body>`)
    const { samples } = await page.evaluate(collectSurfaces, {})
    await page.close()
    const ring = samples.find((sample) => sample.check === 'focus-ring')
    assert.equal(ring.bg, '#ffffff')
    assert.ok(ring.ratio > 3)
  })
})

describe('a two-tone focus ring', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const ringOn = async (css) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>:focus-visible{outline:2px solid #5b3fe4;outline-offset:2px;${css}}</style><body style="margin:0;background:#5b3fe4"><button style="margin:20px;border:0;background:#fff">Nghe</button></body>`)
    const { samples } = await page.evaluate(collectSurfaces, {})
    await page.close()
    return samples.find((sample) => sample.check === 'focus-ring')
  }

  it('fails on a surface of its own colour, and passes once a halo in the page colour fills the offset', async () => {
    assert.equal((await ringOn('')).ratio, 1)
    const twoTone = await ringOn('box-shadow:0 0 0 2px #ffffff')
    assert.equal(twoTone.bg, '#ffffff')
    assert.ok(twoTone.ratio > 3)
  })

  it('measures bottom-only underline focus contrast against the page background', async () => {
    const checkUnderline = async (color) => {
      const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
      await page.setContent(
        `<style>input{border:0;border-bottom:1.5px solid #999;outline:none;background:transparent}input:focus-visible{border-bottom:2px solid ${color}}</style><body style="margin:0;background:#ffffff"><input aria-label="blank" style="margin:20px;height:28px" /></body>`,
      )
      const { samples } = await page.evaluate(collectSurfaces, {})
      await page.close()
      return samples.find((sample) => sample.check === 'focus-ring')
    }
    const faint = await checkUnderline('#eeeeee')
    assert.ok(faint.ratio < 3, `expected faint underline < 3, got ${faint.ratio}`)
    const clear = await checkUnderline('#c85a17')
    assert.ok(clear.ratio >= 3, `expected clear underline >= 3, got ${clear.ratio}`)
  })
})
