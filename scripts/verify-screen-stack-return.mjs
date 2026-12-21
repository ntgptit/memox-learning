// Stack return (defect 2026-12-12-action-group-stuck-stacked-after-widening): an ActionGroup that stacked on a narrow window goes back to one row when
// the window is wide again. verify-screen opens each width on a freshly loaded route, so a group that stayed stacked after the window grew (the hook
// measured the room in the stacked form, where a md:w-auto group is only as wide as its widest button) was never seen.
// Measure, once per route and state in a `--final` run, at 1440 light: the stacked flag of every drawn `[data-slot="action-group"]`, then the window
// shrinks to 360 and opens to 1440 again, and the flags are read once more. Rule: a group whose flag differs from before the round trip fails.
// collectStackFlags runs in the page (page.evaluate, self-contained); classifyStackReturn is pure, so the unit tests cover the rule.

/** The width the probe runs at (the desktop width of `--final`) and the narrow width of the round trip (the phone width of `--final`). */
export const STACK_RETURN_WIDTH = 1440
export const STACK_RETURN_NARROW = 360

/** Whether a row runs the probe: a `--final` run, at 1440, light (one round trip per route and state; dark repeats the same layout). */
export function runsStackReturn(row, final) {
  return final && row.width === STACK_RETURN_WIDTH && row.mode === 'light' && !row.overflowOnly
}

/** Runs in the page: every drawn action group, in document order, with its stacked flag and the start of its words. */
export function collectStackFlags() {
  return [...document.querySelectorAll('[data-slot="action-group"]')]
    .filter((element) => element.getClientRects().length > 0)
    .map((element) => ({ label: (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40), stacked: element.hasAttribute('data-stacked') }))
}

/** The groups whose flag changed over the round trip: [{ label, before, after }]. A different set of groups (a screen that draws other groups per form factor) is not compared. Pure. */
export function classifyStackReturn(before, after) {
  if (before.length !== after.length || before.some((group, index) => group.label !== after[index].label)) return []
  return before.flatMap((group, index) => (group.stacked === after[index].stacked ? [] : [{ label: group.label, before: group.stacked, after: after[index].stacked }]))
}

const form = (stacked) => (stacked ? 'stacked' : 'one row')
const describe = (entry) => `stack return: the action group "${entry.label}" is ${form(entry.after)} after the window went to ${STACK_RETURN_NARROW} px and back to ${STACK_RETURN_WIDTH} px (it was ${form(entry.before)})`

export function stackReturnFailures(row) {
  return (row.stackReturn ?? []).map(describe)
}

/** Shrinks the open page to 360 and opens it to 1440 again; `resize(page, width)` and `settle(page)` are verify-screen's own. */
export async function measureStackReturn(page, { resize, settle }) {
  const before = await page.evaluate(collectStackFlags)
  if (before.length === 0) return { stackReturn: [] }
  await resize(page, STACK_RETURN_NARROW)
  await settle(page)
  await resize(page, STACK_RETURN_WIDTH)
  await settle(page)
  return { stackReturn: classifyStackReturn(before, await page.evaluate(collectStackFlags)) }
}
