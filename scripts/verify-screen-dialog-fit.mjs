// Dialog fit (M26 step 26.3; review findings UI-C-007 and UI-A-001, docs/process/m24-cross-review/findings/ui-c-007.md, ui-a-001.md): an open dialog
// or alert dialog lies wholly in the viewport. The Khoảng ôn dialog was 923 px tall on a 360 × 640 phone, centred, so its title, its close button and
// its Xong button lay outside the screen and could not be reached; the group wizard lost its Trước button the same way. verify:screen measured the
// page under the dialog and called both rows clean: no probe looked at where an open dialog lies.
// collectDialogFit runs in the page (page.evaluate, self-contained); classifyDialogFit is pure, so the unit tests cover the rule.
//
// Measure: every drawn `[role="dialog"]` and `[role="alertdialog"]` (a closing one, `data-closed` or `data-ending-style`, is skipped); its box against
// innerWidth × innerHeight, with the box of its title and of its footer (the action row) and whether a part of it scrolls, for the report.
// Rule: the box runs past an edge of the viewport by more than DIALOG_FIT_SLACK px. It blocks at a phone width (≤ 600) and from 1280, at every text
// size (the agreed fix of UI-A-001 names the "Rất lớn" size, "Lớn" 125% since 2026-12-24); at 768 and 1024 it warns (docs/runbooks/verify-screen.md: a new probe blocks at 360 and
// 1440 only).
import { appendFileSync } from 'node:fs'

/** The pixels of rounding a dialog may run past an edge. */
export const DIALOG_FIT_SLACK = 1
/**
 * The floor of a scrolling dialog body (DialogBody, AlertDialogBody: min-height min(6rem, its content)). Review round 1 of 26.3 (C1): the body of
 * "Sửa câu 1" at 360 × 640, "Rất lớn" showed 6 of its 1369 px while the dialog stayed in the viewport; below the floor the whole dialog scrolls instead.
 */
export const BODY_FLOOR_REM = 6

/** Whether the rule blocks at a width: a phone (≤ 600) or a desktop from 1280; 768 and 1024 only warn. */
export function dialogFitMode(width) {
  return width <= 600 || width >= 1280 ? 'block' : 'warn'
}

/** Runs in the page: every open dialog with its box, the boxes of its title and action row, and whether a part of it scrolls. */
export function collectDialogFit() {
  const round = (value) => Math.round(value * 10) / 10
  const edges = (element) => {
    if (element === null) return null
    const box = element.getBoundingClientRect()
    return { top: round(box.top), bottom: round(box.bottom) }
  }
  const found = []
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  for (const dialog of document.querySelectorAll('[role="dialog"], [role="alertdialog"]')) {
    if (dialog.matches('[data-closed], [data-ending-style], [data-slot="toast"]')) continue
    const style = getComputedStyle(dialog)
    const box = dialog.getBoundingClientRect()
    if (style.display === 'none' || style.visibility === 'hidden' || box.width === 0 || box.height === 0) continue
    const labelledBy = dialog.getAttribute('aria-labelledby')
    const named = labelledBy === null ? null : document.getElementById(labelledBy.split(' ')[0])
    const label = (dialog.getAttribute('aria-label') ?? named?.textContent ?? '').trim().slice(0, 60)
    const scrolls = [dialog, ...dialog.querySelectorAll('*')].some((element) => {
      const overflow = getComputedStyle(element).overflowY
      return (overflow === 'auto' || overflow === 'scroll') && element.scrollHeight > element.clientHeight + 1
    })
    const body = dialog.querySelector('[data-slot="dialog-body"], [data-slot="alert-dialog-body"]')
    found.push({
      rem,
      body: body === null ? null : { visible: body.clientHeight, content: body.scrollHeight },
      role: dialog.getAttribute('role'),
      label,
      box: { top: round(box.top), bottom: round(box.bottom), left: round(box.left), right: round(box.right) },
      viewport: { width: innerWidth, height: innerHeight },
      title: edges(dialog.querySelector('[data-slot$="-title"]') ?? named),
      actions: edges(dialog.querySelector('[data-slot$="-footer"]')),
      scrolls,
    })
  }
  return found
}

/** The dialogs that run past the viewport: each with how far above, below, left and right (0 when inside). Pure. */
export function classifyDialogFit(found) {
  const over = []
  for (const entry of found ?? []) {
    const { box, viewport } = entry
    const past = {
      above: round(-box.top),
      below: round(box.bottom - viewport.height),
      left: round(-box.left),
      right: round(box.right - viewport.width),
    }
    const { body, rem } = entry
    const scrolls = body != null && body.content > body.visible + 1
    const bodyShort = scrolls && rem !== undefined ? round(BODY_FLOOR_REM * rem - body.visible) : 0
    if (Object.values(past).every((value) => value <= DIALOG_FIT_SLACK) && bodyShort <= DIALOG_FIT_SLACK) continue
    over.push({ ...entry, bodyShort: Math.max(0, bodyShort), ...Object.fromEntries(Object.entries(past).map(([side, value]) => [side, Math.max(0, value)])) })
  }
  return over
}

function round(value) {
  return Math.round(value * 10) / 10
}

const describe = (entry) => {
  const name = `the ${entry.role === 'alertdialog' ? 'alert dialog' : 'dialog'} "${entry.label}"`
  if ((entry.bodyShort ?? 0) > DIALOG_FIT_SLACK && [entry.above, entry.below, entry.left, entry.right].every((value) => value <= DIALOG_FIT_SLACK)) {
    return `dialog fit: ${name}: its body shows ${Math.round(entry.body.visible)} of its ${Math.round(entry.body.content)} px, under the floor of ${Math.round(BODY_FLOOR_REM * entry.rem)} px (${BODY_FLOOR_REM} rem): the whole dialog should scroll instead (UI-C-007)`
  }
  const sides = [['above', entry.above], ['below', entry.below], ['left of', entry.left], ['right of', entry.right]].filter(([, value]) => value > DIALOG_FIT_SLACK)
  const runs = sides.map(([side, value]) => `${Math.round(value)} px ${side}`).join(' and ')
  const parts = [entry.title && `title top ${Math.round(entry.title.top)}`, entry.actions && `actions bottom ${Math.round(entry.actions.bottom)}`].filter(Boolean).join(', ')
  const tall = Math.round(entry.box.bottom - entry.box.top)
  return `dialog fit: ${name} (${tall} px tall) runs ${runs} the ${entry.viewport.width} × ${entry.viewport.height} viewport${parts ? `; ${parts}` : ''} (UI-C-007)`
}

export function dialogFitFailures(row, mode = dialogFitMode(row.width)) {
  return mode === 'block' ? (row.dialogFit ?? []).map(describe) : []
}

export function dialogFitWarnings(row, mode = dialogFitMode(row.width)) {
  return mode === 'block' ? [] : (row.dialogFit ?? []).map(describe)
}

/** Measures the open page; with VERIFY_R2_LOG set it appends every open dialog of the row (inside or not) to that JSONL file, for the report. */
export async function measureDialogFit(page, where, log = process.env.VERIFY_R2_LOG) {
  const found = await page.evaluate(collectDialogFit)
  if (log && found.length > 0) appendFileSync(log, found.map((entry) => JSON.stringify({ probe: 'dialog-fit', ...where, ...entry })).join('\n') + '\n')
  return { dialogFit: classifyDialogFit(found) }
}
