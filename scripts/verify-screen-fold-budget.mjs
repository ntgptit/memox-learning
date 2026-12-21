// Fold budget (P6 of the M24 home review round 2, docs/process/m24-home-review/r2/README.md): the band at the head of a page ([data-part="band"]) must
// leave the next block's title on the first screen of a small phone. The owner's photo showed the home hero filling 81 % of what is seen between the
// top bar and the tab bar.
// collectFoldBudget runs in the page (page.evaluate, self-contained) at the top of the page; classifyFoldBudget is pure, so the unit tests cover the rule.
//
// Measure: gap = top of the tab bar ([data-slot="tab-bar"], sticky at the bottom of the screen) − bottom of the band, both at scroll 0. A negative gap
// is the part of the band under the tab bar. Rule (owner's direction "giảm 30%"; README section 4 awaits the owner's yes): at 360 × 640 and the
// normal text size, gap ≥ 48 px; a band with no block after it is exempt; at "Rất lớn" (xl) it is reported, never held against the screen.
// Mode: FOLD_BUDGET_MODE 'block' (owner 2026-12-11: ≥ 48 px at 360 × 640, normal size): a short band fails the row; at "Rất lớn" it is reported only.
import { appendFileSync } from 'node:fs'

export const FOLD_BUDGET_MODE = 'block'
/** The room (px) between the band and the tab bar that shows the next block's title. */
export const FOLD_BUDGET_MIN = 48
/** The small phone the rule is measured on. */
export const FOLD_HEIGHT = 640

/** Runs in the page: the band and tab bar at scroll 0, or null when the page has no band or no tab bar (a desktop, an immersive screen). */
export function collectFoldBudget() {
  const band = document.querySelector('[data-part="band"]')
  const tabs = document.querySelector('[data-slot="tab-bar"]')
  if (band === null || tabs === null) return null
  const tabBox = tabs.getBoundingClientRect()
  if (tabBox.height === 0) return null
  scrollTo(0, 0)
  const bandBottom = Math.round(band.getBoundingClientRect().bottom + scrollY)
  const tabTop = tabs.getBoundingClientRect().top + scrollY
  // A block after the band: a later sibling of the band, or of an ancestor up to <main>, that takes room on the page.
  const shown = (element) => {
    const box = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    return box.height > 0 && box.width > 0 && style.visibility !== 'hidden' && style.display !== 'none' && !element.matches('[data-slot="tab-bar"], script, style')
  }
  let followed = false
  for (let node = band; node !== null && node !== document.body && !followed; node = node.parentElement) {
    for (let next = node.nextElementSibling; next !== null; next = next.nextElementSibling) {
      if (shown(next) && next.getBoundingClientRect().top + scrollY >= bandBottom - 1) {
        followed = true
        break
      }
    }
    if (node.tagName === 'MAIN') break
  }
  return { part: 'band', bandBottom, tabTop, gap: Math.round(tabTop - bandBottom), followed }
}

/**
 * The measure of one row against the rule: { over, all }. `over` is what the row reports (gap short of FOLD_BUDGET_MIN at 360 × 640, the band
 * followed by a block; `info` at the xl size); `all` feeds the histogram. Pure.
 */
export function classifyFoldBudget(found, { width, height, textSize }) {
  if (found === null || found === undefined) return { over: [], all: [] }
  const all = [found]
  const ruled = width <= 600 && height === FOLD_HEIGHT && found.followed && found.gap < FOLD_BUDGET_MIN
  return { over: ruled ? [{ ...found, short: FOLD_BUDGET_MIN - found.gap, info: textSize === 'xl' }] : [], all }
}

const describe = (entry) =>
  `band ends ${entry.gap < 0 ? `${-entry.gap} px below` : `${entry.gap} px above`} the tab bar, ${entry.short} px short of the ${FOLD_BUDGET_MIN} px that shows the next block (P6, ${entry.info ? '"Rất lớn": report only' : 'the owner\'s rule'})`

export function foldBudgetFailures(row, mode = FOLD_BUDGET_MODE) {
  const over = (row.foldBudget ?? []).filter((entry) => !entry.info)
  return mode !== 'block' || over.length === 0 ? [] : over.map((entry) => `fold budget: ${describe(entry)}`)
}

export function foldBudgetWarnings(row, mode = FOLD_BUDGET_MODE) {
  const over = (row.foldBudget ?? []).filter((entry) => mode !== 'block' || entry.info)
  return over.map((entry) => `fold budget: ${describe(entry)}`)
}

/** Measures the open page; with VERIFY_R2_LOG set it appends the row's measure to that JSONL file for the distribution (scripts/r2-probes-report.mjs). */
export async function measureFoldBudget(page, where, log = process.env.VERIFY_R2_LOG) {
  const { over, all } = classifyFoldBudget(await page.evaluate(collectFoldBudget), where)
  if (log && all.length > 0) appendFileSync(log, all.map((entry) => JSON.stringify({ probe: 'fold-budget', ...where, ...entry })).join('\n') + '\n')
  return { foldBudget: over }
}
