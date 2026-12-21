// Geometry of a rendered page for scripts/verify-screen.mjs (P2 of the visual-quality findings, 2026-12-08): measures what a screenshot read by eye misses.
//   near misses: two sibling boxes whose edges are 1.5 to 8 CSS px apart. Exactly equal edges are aligned; a clearly larger offset is a choice (an indent, a
//     shorter card); a few pixels off is almost always an accident (the defect-log pattern visual-hierarchy-gap). Compared: in a row, the top and bottom of
//     surfaces (a border, a background or a shadow: cards, panels), or their heights when they are centred on one line; in a stack, the left edge of every pair
//     of neighbours, and the right edge of surfaces, unless the pair is centred on one axis (an icon above its label).
//   long lines: at a desktop width, wrapped text whose lines average more than MAX_LINE_CHARS characters (a stretched column is hard to read).
// collectGeometry runs in the page (page.evaluate); the other functions are pure, so the unit tests cover the rules.

export const NEAR_MISS_MIN = 1.5
export const NEAR_MISS_MAX = 8
export const MAX_LINE_CHARS = 100
export const DESKTOP_MIN_WIDTH = 1024

const near = (a, b) => {
  const delta = Math.abs(a - b)
  return delta > NEAR_MISS_MIN && delta < NEAR_MISS_MAX ? Math.round(delta * 10) / 10 : 0
}

/** Two spans share their centre (within the near-miss floor) while their starts differ: centred, not edge-aligned. */
const centred = (start1, end1, start2, end2) => Math.abs(start1 - start2) > NEAR_MISS_MIN && Math.abs((start1 + end1) / 2 - (start2 + end2) / 2) <= NEAR_MISS_MIN

/** Pairs of sibling edges that almost line up, one entry per edge: { group, edge, delta, a, b }. */
export function nearMisses(groups) {
  const misses = []
  for (const group of groups) {
    const children = [...group.children].sort((a, b) => a.top - b.top || a.left - b.left)
    for (let index = 1; index < children.length; index += 1) {
      const above = children[index - 1]
      const below = children[index]
      const overlap = Math.min(above.bottom, below.bottom) - Math.max(above.top, below.top)
      const inRow = overlap > 0.5 * Math.min(above.bottom - above.top, below.bottom - below.top)
      const edges = []
      if (inRow && above.surface && below.surface) {
        // Centred on one line (buttons of different sizes): the difference is their height, reported once.
        if (centred(above.top, above.bottom, below.top, below.bottom)) edges.push(['height', above.bottom - above.top, below.bottom - below.top])
        else edges.push(['top', above.top, below.top], ['bottom', above.bottom, below.bottom])
      }
      // A stack centred on one axis (an icon above its label) is aligned on its centre, not on its edges.
      if (!inRow && overlap <= 0 && !centred(above.left, above.right, below.left, below.right)) {
        edges.push(['left', above.left, below.left])
        if (above.surface && below.surface) edges.push(['right', above.right, below.right])
      }
      for (const [edge, first, second] of edges) {
        const delta = near(first, second)
        if (delta > 0) misses.push({ group: group.label, edge, delta, a: above.label, b: below.label })
      }
    }
  }
  return misses
}

/** Wrapped text blocks past the readable measure at a desktop width; none on a phone (the column is the screen). */
export function longLines(blocks, width) {
  if (width < DESKTOP_MIN_WIDTH) return []
  return blocks.filter((block) => block.lines >= 2 && block.chars / block.lines > MAX_LINE_CHARS)
}

/** Runs in the page: sibling boxes of every element with two or more laid-out children, and the wrapped text blocks. Self-contained (serialised by Playwright). */
export function collectGeometry() {
  const label = (element) => {
    const text = (element.getAttribute('aria-label') || element.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 32)
    return `${element.tagName.toLowerCase()}${text === '' ? '' : ` "${text}"`}`
  }
  const isSurface = (style) => (style.borderTopStyle !== 'none' && parseFloat(style.borderTopWidth) > 0)
    || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(style.backgroundColor) || style.boxShadow !== 'none'
  const shown = (element, rect, style) => rect.width > 1 && rect.height > 1 && style.visibility !== 'hidden' && Number(style.opacity) > 0
  const groups = []
  const blocks = []
  for (const parent of document.querySelectorAll('body *')) {
    if (parent.closest('[aria-hidden="true"], #__verify_probe, svg')) continue
    const readingProse = parent.matches('[data-reading-text]')
    const children = []
    for (const child of parent.children) {
      const style = getComputedStyle(child)
      if (style.position === 'absolute' || style.position === 'fixed') continue
      if (readingProse && style.display === 'inline') continue
      const rect = child.getBoundingClientRect()
      if (!shown(child, rect, style)) continue
      children.push({ left: rect.left, right: rect.right, top: rect.top + scrollY, bottom: rect.bottom + scrollY, surface: isSurface(style), label: label(child) })
    }
    if (children.length >= 2) groups.push({ label: label(parent), children })
    // Text of the element itself (not of its children): its number of lines from its height and line height.
    const ownText = [...parent.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join('').replace(/\s+/g, ' ').trim()
    if (ownText.length < 60) continue
    const style = getComputedStyle(parent)
    const rect = parent.getBoundingClientRect()
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.4
    const chars = (parent.textContent || '').replace(/\s+/g, ' ').trim().length
    blocks.push({ label: label(parent), chars, lines: Math.max(1, Math.round(rect.height / lineHeight)) })
  }
  return { groups, blocks }
}
