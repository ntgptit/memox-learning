// An error block in the data state (WP 24.2x; defect 2026-12-10-verify-screen-exam-attempts-wrong-seed): a run that seeds data and opens a route
// whose id the seed does not hold measures the error page, and every other check passes on it. So a row of the data state (or of a run without a
// seed) fails when the page shows an error block:
//   - a destructive Alert of components/ui (`data-slot="alert"` with `data-variant="destructive"`), the error block of every screen and of
//     shared/ui/data-table;
//   - any other visible `role="alert"` with text (a field error, a line of an audio player);
//   - a block marked `data-state="error"` (the shared marker; none needs it yet: every error block above is an Alert);
//   - the 404 page (`data-state="not-found"` on app/routing/not-found-view.tsx).
// Left out: a default (information) Alert, such as the offline notice, and a toast of `data-type="error"` unless it covers TOAST_COVER_SHARE of the
// viewport (a toast passes; one that hides the screen does not). The empty state may show an error block (warning only). `--expect-error yes`
// measures an error page on purpose: the row then fails when the page shows none.
// collectErrorBlocks runs in the page (page.evaluate); the rules are pure functions, so the unit tests cover them.

/** A toast counts as an error block only when it covers this share of the viewport. */
export const TOAST_COVER_SHARE = 0.5

/** Runs in the page: [{ kind: 'alert' | 'error-state' | 'not-found' | 'toast', text, cover }] for every visible error block, in document order. */
export function collectErrorBlocks() {
  const visible = (element) => {
    if (element.closest('[hidden], [inert]') !== null) return false
    const rect = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0
  }
  const area = window.innerWidth * window.innerHeight
  const cover = (element) => {
    const rect = element.getBoundingClientRect()
    const width = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0))
    const height = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0))
    return Math.round(((width * height) / area) * 1000) / 1000
  }
  const textOf = (element) => (element.innerText ?? element.textContent).trim().replace(/\s+/g, ' ').slice(0, 80)
  const kindOf = (element) => {
    if (element.closest('[data-slot="toast"]') !== null) return element.closest('[data-slot="toast"][data-type="error"]') === null ? null : 'toast'
    if (element.matches('[data-state="not-found"]')) return 'not-found'
    if (element.matches('[data-state="error"]')) return 'error-state'
    if (element.matches('[data-slot="alert"]')) return element.getAttribute('data-variant') === 'destructive' ? 'alert' : null
    return 'alert'
  }
  const blocks = []
  const seen = []
  for (const element of document.querySelectorAll('[role="alert"], [data-state="error"], [data-state="not-found"], [data-slot="toast"][data-type="error"]')) {
    // One block per error: a role=alert inside a block already counted (an Alert's description, a toast's title) is the same error.
    if (seen.some((outer) => outer.contains(element)) || !visible(element) || textOf(element) === '') continue
    const kind = kindOf(element)
    if (kind === null) continue
    const block = kind === 'toast' ? element.closest('[data-slot="toast"]') : element
    seen.push(block)
    blocks.push({ kind, text: textOf(block), cover: cover(block) })
  }
  return blocks
}

const counts = (block) => block.kind !== 'toast' || block.cover >= TOAST_COVER_SHARE
const named = (block) => `(${block.kind}): "${block.text}"`

/** The failures of a row: an error block in the data state, or none when the run expects one (`--expect-error yes`). */
export function errorStateFailures(row) {
  if (row.errorBlocks === undefined) return []
  const blocks = row.errorBlocks.filter(counts)
  if (row.expectError) return blocks.length > 0 ? [] : ['--expect-error yes, but the page shows no error block (role=alert, data-state="error" or the 404 page)']
  if (row.state === 'empty' || blocks.length === 0) return []
  return [`the ${row.state || 'data'} state shows an error block ${named(blocks[0])}${blocks.length > 1 ? ` and ${blocks.length - 1} more` : ''}; measure a page with data, or pass --expect-error yes`]
}

/** The warnings of a row: an error block in the empty state (a read that failed on the empty account may be by design). */
export function errorStateWarnings(row) {
  if (row.errorBlocks === undefined || row.expectError || row.state !== 'empty') return []
  const blocks = row.errorBlocks.filter(counts)
  return blocks.length === 0 ? [] : [`the empty state shows an error block ${named(blocks[0])}${blocks.length > 1 ? ` and ${blocks.length - 1} more` : ''}`]
}
