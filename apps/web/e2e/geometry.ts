import { expect, type Locator, type Page } from '@playwright/test'

/**
 * Geometry assertions for layout specs: measured boxes, not screenshots, so they hold at any width and say which element is off.
 * Every helper takes a tolerance in CSS px. The defaults are deliberately small: raise one only with a reason written next to the call.
 */

/** Boxes are laid out on fractions of a pixel; two edges meant to coincide can differ by a rounding step, not more. */
export const EDGE_TOLERANCE = 0.5
/** A text run sits on its font's baseline, not on the centre of its line box: Latin text is up to 1.5px off the control's centre. */
export const TEXT_CENTRE_TOLERANCE = 1.5

/** Containers that scroll sideways by design: what overflows inside them is reached by scrolling, not lost. */
export const SIDEWAYS_SCROLLERS = ['[data-slot="tabs-list"]'] as const

export interface Box {
  label: string
  left: number
  right: number
  top: number
  bottom: number
  width: number
  height: number
}

/** The boxes of the elements a locator resolves to, each with a short label (accessible name or text) for failure messages. */
export async function boxesOf(target: Locator): Promise<Box[]> {
  return target.evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect()
      const label = (node.getAttribute('aria-label') ?? node.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
      return { label: `${node.tagName.toLowerCase()} "${label}"`, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height }
    }),
  )
}

function spread(values: readonly number[]): number {
  return values.length === 0 ? 0 : Math.max(...values) - Math.min(...values)
}

function describe(boxes: readonly Box[], pick: (box: Box) => number): string {
  return boxes.map((box) => `${box.label}: ${Math.round(pick(box) * 100) / 100}`).join(' | ')
}

export interface WithinViewportOptions {
  /** Where to look; the whole document by default, so overlays rendered in a portal and fixed bars are checked too. */
  root?: string
  /** More containers that scroll sideways on purpose, on top of SIDEWAYS_SCROLLERS (CSS selectors). */
  scrollers?: readonly string[]
}

/**
 * Nothing the learner can see reaches past the left or right edge of the screen.
 *
 * Each visible element is compared with the configured viewport width, not with `scrollWidth`: a bar that is cut off inside a
 * clipping parent never shows in `scrollWidth`, and a phone widens its layout viewport instead of scrolling (the page is then
 * drawn smaller), which `innerWidth` hides. Left out, because they are not a fault:
 * - elements that are not drawn (no box, `display: none`, `visibility: hidden`) and screen-reader-only text (clipped away);
 * - anything inside a container that scrolls sideways by design (SIDEWAYS_SCROLLERS plus `scrollers`); the container itself is checked.
 * Fixed and sticky elements are measured like any other: their box is already in viewport coordinates.
 */
export async function expectWithinViewport(page: Page, { root = 'body', scrollers = [] }: WithinViewportOptions = {}): Promise<void> {
  const viewport = page.viewportSize()
  if (viewport === null) throw new Error('expectWithinViewport needs a fixed viewport')
  const found = await page.evaluate(
    ({ rootSelector, scrollerSelector, width, tolerance }) => {
      const scope = document.querySelector(rootSelector)
      if (scope === null) return { layoutWidth: window.innerWidth, scrollWidth: 0, outside: [`no element matches ${rootSelector}`] }
      // Screen-reader-only text keeps a box (1px, or its padding) that is clipped away entirely.
      const clippedAway = (style: CSSStyleDeclaration, rect: DOMRect) => (rect.width <= 1 && rect.height <= 1) || style.clipPath === 'inset(50%)' || style.clip === 'rect(0px, 0px, 0px, 0px)'
      const hidden = (element: Element, style: CSSStyleDeclaration, rect: DOMRect) =>
        rect.width === 0 || rect.height === 0 || style.display === 'none' || style.visibility === 'hidden' || clippedAway(style, rect) || element.closest('[hidden], [inert]') !== null
      const outside: string[] = []
      for (const element of [scope, ...scope.querySelectorAll('*')]) {
        const rect = element.getBoundingClientRect()
        if (hidden(element, getComputedStyle(element), rect)) continue
        const scroller = element.parentElement?.closest(scrollerSelector) ?? null
        if (scroller !== null) continue
        if (rect.right <= width + tolerance && rect.left >= -tolerance) continue
        const label = (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
        outside.push(`${element.tagName.toLowerCase()}${element.getAttribute('data-slot') === null ? '' : `[${element.getAttribute('data-slot')}]`} "${label}" left=${Math.round(rect.left)} right=${Math.round(rect.right)}`)
      }
      return { layoutWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth, outside }
    },
    { rootSelector: root, scrollerSelector: [...SIDEWAYS_SCROLLERS, ...scrollers].join(', '), width: viewport.width, tolerance: EDGE_TOLERANCE },
  )
  const at = `at ${viewport.width}px`
  expect(found.outside.slice(0, 8), `elements reaching past the screen ${at} (${found.outside.length} in all)`).toEqual([])
  expect(found.layoutWidth, `the layout viewport was widened ${at}: the page would be drawn smaller on a phone`).toBe(viewport.width)
  expect(found.scrollWidth, `the page scrolls sideways ${at}`).toBeLessThanOrEqual(viewport.width)
}

export interface ToleranceOptions {
  tolerance?: number
}

/**
 * The controls of one row have the same height and share one centre line. For rows the design means to be even (a pair of
 * answer buttons, a filter's chips, a toolbar); not a rule for every button of a screen.
 */
export async function expectRowHeightsEqual(row: Locator, { tolerance = EDGE_TOLERANCE }: ToleranceOptions = {}): Promise<void> {
  const boxes = await boxesOf(row)
  expect(boxes.length, 'a row needs at least two controls to compare').toBeGreaterThanOrEqual(2)
  expect(spread(boxes.map((box) => box.height)), `heights differ: ${describe(boxes, (box) => box.height)}`).toBeLessThanOrEqual(tolerance)
  const centres = boxes.map((box) => (box.top + box.bottom) / 2)
  expect(spread(centres), `not on one line: ${describe(boxes, (box) => (box.top + box.bottom) / 2)}`).toBeLessThanOrEqual(tolerance)
}

/** The elements have the same width (equal columns, a list's buttons). */
export async function expectEqualWidths(items: Locator, { tolerance = EDGE_TOLERANCE }: ToleranceOptions = {}): Promise<void> {
  const boxes = await boxesOf(items)
  expect(boxes.length, 'nothing to compare').toBeGreaterThanOrEqual(2)
  expect(spread(boxes.map((box) => box.width)), `widths differ: ${describe(boxes, (box) => box.width)}`).toBeLessThanOrEqual(tolerance)
}

export type Edge = 'left' | 'right' | 'top' | 'bottom' | 'centreX' | 'centreY'

const EDGE: Record<Edge, (box: Box) => number> = {
  left: (box) => box.left,
  right: (box) => box.right,
  top: (box) => box.top,
  bottom: (box) => box.bottom,
  centreX: (box) => (box.left + box.right) / 2,
  centreY: (box) => (box.top + box.bottom) / 2,
}

/** The elements line up on one edge or one centre line: the blocks of a page on their left and right, the controls of a column. */
export async function expectAligned(items: Locator | readonly Locator[], edge: Edge, { tolerance = EDGE_TOLERANCE }: ToleranceOptions = {}): Promise<void> {
  const locators = 'evaluateAll' in items ? [items] : items
  const boxes = (await Promise.all(locators.map((locator) => boxesOf(locator)))).flat()
  expect(boxes.length, 'nothing to compare').toBeGreaterThanOrEqual(2)
  expect(spread(boxes.map(EDGE[edge])), `${edge} edges differ: ${describe(boxes, EDGE[edge])}`).toBeLessThanOrEqual(tolerance)
}

/** `inner` sits in the middle of `outer` on the given axis: an icon in its button, a lone button in its row. */
export async function expectCentred(inner: Locator, outer: Locator, { axis = 'both', tolerance = EDGE_TOLERANCE }: ToleranceOptions & { axis?: 'x' | 'y' | 'both' } = {}): Promise<void> {
  const [[innerBox], [outerBox]] = [await boxesOf(inner), await boxesOf(outer)]
  if (innerBox === undefined || outerBox === undefined) throw new Error('expectCentred: one of the locators matches nothing')
  if (axis !== 'y') expect(Math.abs(EDGE.centreX(innerBox) - EDGE.centreX(outerBox)), `${innerBox.label} is off the horizontal centre of ${outerBox.label}`).toBeLessThanOrEqual(tolerance)
  if (axis !== 'x') expect(Math.abs(EDGE.centreY(innerBox) - EDGE.centreY(outerBox)), `${innerBox.label} is off the vertical centre of ${outerBox.label}`).toBeLessThanOrEqual(tolerance)
}

/** The icon of every icon-only button the locator resolves to is centred in its button. */
export async function expectIconsCentred(buttons: Locator, { tolerance = EDGE_TOLERANCE }: ToleranceOptions = {}): Promise<void> {
  const offsets = await buttons.evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const icon = node.querySelector('svg')
      if (icon === null) return []
      const [outer, inner] = [node.getBoundingClientRect(), icon.getBoundingClientRect()]
      const label = node.getAttribute('aria-label') ?? (node.textContent ?? '').trim().slice(0, 40)
      return [{ label, dx: (inner.left + inner.right - outer.left - outer.right) / 2, dy: (inner.top + inner.bottom - outer.top - outer.bottom) / 2 }]
    }),
  )
  expect(offsets.length, 'no button with an icon to measure').toBeGreaterThan(0)
  const off = offsets.filter((offset) => Math.abs(offset.dx) > tolerance || Math.abs(offset.dy) > tolerance).map((offset) => `"${offset.label}" dx=${offset.dx} dy=${offset.dy}`)
  expect(off, 'icons off the centre of their button').toEqual([])
}

/**
 * The visible text of each control is centred on the control's height. Measures the text itself (a Range), so padding
 * that is uneven above and below shows up. Multi-line and clamped labels are not what this is for.
 */
export async function expectTextCentred(controls: Locator, { tolerance = TEXT_CENTRE_TOLERANCE }: ToleranceOptions = {}): Promise<void> {
  const offsets = await controls.evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const range = document.createRange()
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
      const lines: DOMRect[] = []
      for (let text = walker.nextNode(); text !== null; text = walker.nextNode()) {
        const parent = text.parentElement
        if (parent === null || (text.textContent ?? '').trim() === '') continue
        const style = getComputedStyle(parent)
        // Skip text that is not laid out in the control's flow: screen-reader-only labels and badges pinned to a corner.
        const parentBox = parent.getBoundingClientRect()
        if (style.position === 'absolute' || (parentBox.width <= 1 && parentBox.height <= 1)) continue
        range.selectNodeContents(text)
        lines.push(range.getBoundingClientRect())
      }
      if (lines.length === 0) return []
      const outer = node.getBoundingClientRect()
      const centre = (Math.min(...lines.map((line) => line.top)) + Math.max(...lines.map((line) => line.bottom))) / 2
      return [{ label: (node.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40), dy: centre - (outer.top + outer.bottom) / 2 }]
    }),
  )
  expect(offsets.length, 'no control with text to measure').toBeGreaterThan(0)
  const off = offsets.filter((offset) => Math.abs(offset.dy) > tolerance).map((offset) => `"${offset.label}" dy=${Math.round(offset.dy * 100) / 100}`)
  expect(off, 'text off the vertical centre of its control').toEqual([])
}

/**
 * The gaps between consecutive items are the same: the rows of a list, the tiles of a grid's row, a group's chips.
 * `axis` is the direction the items follow each other in.
 */
export async function expectEvenGaps(items: Locator, axis: 'x' | 'y', { tolerance = EDGE_TOLERANCE }: ToleranceOptions = {}): Promise<void> {
  const boxes = await boxesOf(items)
  expect(boxes.length, 'three items make two gaps to compare').toBeGreaterThanOrEqual(3)
  const sorted = [...boxes].sort((a, b) => (axis === 'x' ? a.left - b.left : a.top - b.top))
  const gaps = sorted.slice(1).map((box, index) => (axis === 'x' ? box.left - sorted[index]!.right : box.top - sorted[index]!.bottom))
  expect(spread(gaps), `gaps differ: ${gaps.map((gap) => Math.round(gap * 100) / 100).join(', ')}`).toBeLessThanOrEqual(tolerance)
}

/** The distance from the end of `first` to the start of `second` on `axis`, in CSS px (negative when they overlap). */
export async function gapBetween(first: Locator, second: Locator, axis: 'x' | 'y'): Promise<number> {
  const [[a], [b]] = [await boxesOf(first), await boxesOf(second)]
  if (a === undefined || b === undefined) throw new Error('gapBetween: one of the locators matches nothing')
  return axis === 'x' ? b.left - a.right : b.top - a.bottom
}
