// What a control of a book looks like in the states a still picture never shows: under the pointer, locked, chosen. A series rule and
// a Core rule can both claim such a state; this reads what the browser ends up drawing, in the order the stylesheets were loaded and
// with that order reversed, and compares it with what the series means (docs/plans/ebook-guard-debt-wbs.md, section 4, P5).

/**
 * The stylesheets of the page put in the opposite order, the last one first: a lazy chunk of a book ahead of Core, a palette ahead of
 * its series. Returns the names in the order they were in and in the order they are left in.
 */
/**
 * Core draws a long chapter one page at a time (data-page-pending marks a page that is still to come). A measure taken before the
 * last page stands reads a part of the book and calls it the book, so every tool of this folder waits here first.
 */
export async function waitForEveryPage(page) {
  await page.waitForSelector('[data-page-id="layout-guard"]', { timeout: 60_000 })
  await page.waitForFunction(() => document.querySelectorAll('[data-page-pending]').length === 0, undefined, { timeout: 60_000 })
}

export async function reverseStylesheets(page) {
  return page.evaluate(() => {
    const name = (sheet) => (sheet.getAttribute('href') ?? sheet.getAttribute('data-vite-dev-id') ?? '<style>').replace(/^.*\//, '')
    const sheets = [...document.head.querySelectorAll('link[rel="stylesheet"], style')]
    for (const sheet of [...sheets].reverse()) document.head.append(sheet)
    return { before: sheets.map(name), after: [...document.head.querySelectorAll('link[rel="stylesheet"], style')].map(name) }
  })
}

const read = (page, selector, index, props) =>
  page.evaluate(
    ({ selector, index, props }) => {
      const style = getComputedStyle(document.querySelectorAll(selector)[index])
      return Object.fromEntries(props.map((prop) => [prop, style.getPropertyValue(prop)]))
    },
    { selector, index, props },
  )

/** What a declaration computes to on an element of the book: the expected side of every comparison, so no colour is written here. */
const resolve = (page, declarations) =>
  page.evaluate((declarations) => {
    const probe = document.createElement('div')
    document.querySelector('[data-ebook-root]').append(probe)
    const out = {}
    for (const [name, { prop, value }] of Object.entries(declarations)) {
      probe.style.cssText = `border-style: solid; ${prop}: ${value}`
      out[name] = getComputedStyle(probe).getPropertyValue(prop)
    }
    probe.remove()
    return out
  }, declarations)

const TOPIK_PAGE = '[data-page-id="tr-lay-states"]'
const TOPIK_FREE = `${TOPIK_PAGE} .eb-choice-btn.tr-exam-choice:not(.eb-choice-selected)`
const TOPIK_CHOSEN = `${TOPIK_PAGE} .eb-choice-btn.tr-exam-choice.eb-choice-selected`
const TOPIK_BADGES = { 'at rest': `${TOPIK_PAGE} .tr-visual-option:not(.eb-choice-selected) .eb-option-badge`, chosen: `${TOPIK_PAGE} .tr-visual-option.eb-choice-selected .eb-option-badge` }

/** The exam choice and the picture choice of the TOPIK series (series/topik/styles/exam.css), state by state, on tests/layout/topik-layout-pages.ts. */
async function topikChoiceStates(page) {
  const failures = []
  const expected = await resolve(page, {
    none: { prop: 'background-color', value: 'transparent' },
    accent: { prop: 'border-top-color', value: 'var(--eb-accent)' },
    soft: { prop: 'background-color', value: 'var(--eb-surface-soft)' },
    chosen: { prop: 'background-color', value: 'color-mix(in srgb, var(--eb-accent) 13%, var(--eb-paper))' },
    frame: { prop: 'border-top-width', value: '1.5px' },
    noFrame: { prop: 'border-top-width', value: '0px' },
  })
  const props = ['border-top-color', 'border-top-width', 'background-color']
  const states = async (name, selector, atRest, underPointer, locked) => {
    const control = page.locator(selector).first()
    if ((await control.count()) === 0) return failures.push(`${name}: none on the page`)
    const check = async (state, [border, fill]) => {
      const got = await read(page, selector, 0, props)
      const want = { 'border-top-color': border, 'border-top-width': expected.frame, 'background-color': fill }
      for (const prop of props) if (got[prop] !== want[prop]) failures.push(`${name}, ${state}: ${prop} is ${got[prop]}, the series means ${want[prop]}`)
    }
    await control.scrollIntoViewIfNeeded()
    await page.mouse.move(0, 0)
    await check('at rest', atRest)
    await control.hover()
    await check('under the pointer', underPointer)
    await control.evaluate((el) => (el.disabled = true))
    await check('locked, under the pointer', locked)
    await page.mouse.move(0, 0)
    await check('locked', locked)
    await control.evaluate((el) => (el.disabled = false))
  }
  const { none, accent, soft, chosen } = expected
  await states('exam choice', TOPIK_FREE, [none, none], [accent, soft], [none, none])
  await states('chosen exam choice', TOPIK_CHOSEN, [accent, chosen], [accent, soft], [accent, chosen])

  for (const [state, selector] of Object.entries(TOPIK_BADGES)) {
    if ((await page.locator(selector).count()) === 0) {
      failures.push(`badge of a picture choice, ${state}: none on the page`)
      continue
    }
    const got = await read(page, selector, 0, ['border-top-width', 'background-color'])
    if (got['border-top-width'] !== expected.noFrame || got['background-color'] !== none) failures.push(`badge of a picture choice, ${state}: ${JSON.stringify(got)}, the series means no frame and no fill`)
  }
  return failures
}

const CHECKS = [{ books: 'topik/', run: topikChoiceStates }]

/** The states of the controls of one book, in the order the stylesheets came in and reversed. The page is left with the order reversed. */
export async function collectStateStyles(page, book) {
  const failures = []
  for (const { books, run } of CHECKS) {
    if (!book.startsWith(books)) continue
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' })
    for (const issue of await run(page)) failures.push(`${book} ${issue}`)
    if ((await reverseStylesheets(page)).before.length < 2) failures.push(`${book} one stylesheet only, so there is no order to reverse`)
    for (const issue of await run(page)) failures.push(`${book} stylesheets reversed: ${issue}`)
  }
  return failures
}
