// Ragged actions (P8 of the M24 home review round 2, docs/process/m24-home-review/r2/README.md): a wrapping group of action buttons or links that
// breaks into uneven lines. The owner's photo: the home page's tools "Tìm thẻ", "Nhập thẻ", "Tạo bộ" on two lines, two above and one below.
// collectRaggedActions runs in the page (page.evaluate, self-contained); classifyRaggedActions is pure, so the unit tests cover the rule.
//
// Measure: every visible flex container with flex-wrap whose 2 to 5 visible children are all actions (a button or a link, or a wrapper holding exactly
// one) and none a chip or filter (Toggle, ToggleGroup item, Badge, a pressed/radio/tab/checkbox/switch control, data-chip), in a container that is not a
// filter bar (data-filter-bar): chips and filters are out of the owner's rule (2026-12-11), and the markup says which they are. Children are split into lines by
// their tops (within 2 px). One line is fine. Several lines are recorded with the count of each line and, when every line holds one action (a stack),
// how many are narrower than the line. Reported: unequal lines (a short last line), or a stack with a narrow button.
// Mode: RAGGED_ACTIONS_MODE 'block' at the normal and the large text sizes ("Rất lớn" then, "Lớn" 125% since 2026-12-24) since the round after P8 (0 places left once chips and filter bars are
// left out by their markup; Lead 2026-12-11). The first pass warned and reported the distribution (r2/probes.md).
import { appendFileSync } from 'node:fs'

export const RAGGED_ACTIONS_MODE = 'block'

/** Runs in the page: [{ part, rows, stackedNarrow, labels }] for every action group that wraps to two lines or more. Self-contained. */
export function collectRaggedActions() {
  const TOP_TOLERANCE = 2
  const ACTION = 'button, a[href], [role="button"], [role="link"]'
  // A chip: a toggle, a badge, a pressed/radio/tab/checkbox/switch control, or an element the markup marks as one (data-chip: a status pill).
  const CHIP = '[data-chip], [data-slot="toggle"], [data-slot="toggle-group-item"], [data-slot="badge"], [aria-pressed], [role="radio"], [role="tab"], [role="checkbox"], [role="switch"]'
  const visible = (element) => {
    const box = element.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return false
    const style = getComputedStyle(element)
    return style.visibility !== 'hidden' && style.display !== 'none'
  }
  const actionOf = (child) => {
    if (child.matches(ACTION)) return child
    const inner = child.querySelectorAll(ACTION)
    return inner.length === 1 ? inner[0] : null
  }
  const out = []
  for (const container of document.querySelectorAll('body *')) {
    const style = getComputedStyle(container)
    if (!style.display.includes('flex') || !style.flexWrap.startsWith('wrap') || !visible(container)) continue
    if (container.closest('[aria-hidden="true"]')) continue
    // A filter bar (data-filter-bar in the markup: filter, order and selection-mode controls) wraps like filters (DESIGN.md "Nhóm nút").
    if (container.matches('[data-filter-bar]')) continue
    const children = [...container.children].filter(visible)
    if (children.length < 2 || children.length > 5) continue
    const actions = children.map(actionOf)
    if (actions.some((action) => action === null || action.matches(CHIP) || action.closest(CHIP) !== null)) continue
    const boxes = children.map((child) => child.getBoundingClientRect())
    const order = boxes.map((box, index) => ({ box, index })).sort((a, b) => a.box.top - b.box.top || a.box.left - b.box.left)
    const lines = []
    for (const entry of order) {
      const line = lines.at(-1)
      if (line !== undefined && Math.abs(entry.box.top - line[0].box.top) <= TOP_TOLERANCE) line.push(entry)
      else lines.push([entry])
    }
    if (lines.length < 2) continue
    const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
    const lineWidth = container.clientWidth - padding
    const stacked = lines.every((line) => line.length === 1)
    const stackedNarrow = stacked ? boxes.filter((box) => box.width < lineWidth - 2).length : 0
    out.push({
      part: container.closest('[data-part]')?.getAttribute('data-part') ?? '',
      rows: lines.map((line) => line.length),
      stackedNarrow,
      labels: actions.map((action) => (action.getAttribute('aria-label') || action.innerText || action.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28)),
    })
  }
  return out
}

/** The groups of one row against the rule: { over, all }. Pure. */
export function classifyRaggedActions(entries) {
  const all = [...(entries ?? [])]
  const over = []
  for (const entry of all) {
    const even = entry.rows.every((count) => count === entry.rows[0])
    if (!even) over.push({ ...entry, reason: entry.rows.at(-1) < entry.rows[0] ? 'short last line' : 'uneven lines' })
    else if (entry.rows[0] === 1 && entry.stackedNarrow > 0) over.push({ ...entry, reason: 'stack with a narrow button' })
  }
  return { over, all }
}

const describe = (entry) => `${entry.rows.join(' + ')} at ${entry.part || '(no data-part)'}, ${entry.reason} (${entry.labels.map((label) => `"${label}"`).join(', ')})`

export function raggedActionsFailures(row, mode = RAGGED_ACTIONS_MODE) {
  const over = row.raggedActions ?? []
  return mode !== 'block' || over.length === 0 ? [] : [`${over.length} action group(s) wrapped unevenly (P8): ${over.slice(0, 3).map(describe).join('; ')}`]
}

export function raggedActionsWarnings(row, mode = RAGGED_ACTIONS_MODE) {
  const over = row.raggedActions ?? []
  return mode === 'block' || over.length === 0 ? [] : [`${over.length} action group(s) wrapped unevenly (P8, warning): ${over.slice(0, 3).map(describe).join('; ')}`]
}

/** Measures the open page; with VERIFY_R2_LOG set it appends every wrapped group to that JSONL file for the distribution. */
export async function measureRaggedActions(page, where, log = process.env.VERIFY_R2_LOG) {
  const { over, all } = classifyRaggedActions(await page.evaluate(collectRaggedActions))
  if (log && all.length > 0) appendFileSync(log, all.map((entry) => JSON.stringify({ probe: 'ragged-actions', ...where, ...entry, reason: over.find((found) => found === entry || (found.part === entry.part && found.labels.join() === entry.labels.join()))?.reason ?? null })).join('\n') + '\n')
  return { raggedActions: over }
}
