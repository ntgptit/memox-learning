// Pairing of the concept and the real screen by `data-part` (M24, WBS 24.1t): the concept generator names every block and element (tools/parts.py), the
// real screen puts the same names on its matching elements (24.2, rule in docs/runbooks/screen-compare.md). A name on one side only is a finding.
// collectParts runs in the page (page.evaluate); pairParts and conceptCacheKey are pure, so the unit tests cover them.
import { createHash } from 'node:crypto'

export const MISSING = 'không có data-part'

/**
 * Runs in the page: every [data-part] in document order, in page coordinates. A part in a fixed or sticky element (top bar, tab bar) keeps viewport
 * coordinates and `fixed: true`: crop.py cuts it from the viewport shot, since a whole-page shot does not draw it where it was measured.
 */
export function collectParts() {
  const PROPS = ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'color', 'background-color', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-radius', 'padding', 'gap', 'box-shadow']
  const TEXT = ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'color']
  const pick = (style, names) => Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]))
  const textStyle = (element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, { acceptNode: (node) => (node.textContent.trim() && node.parentElement && getComputedStyle(node.parentElement).display !== 'none' && node.parentElement.getBoundingClientRect().width > 1 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) })
    const node = walker.nextNode()
    return node === null ? null : pick(getComputedStyle(node.parentElement), TEXT)
  }
  const fixedOf = (element) => {
    for (let node = element; node !== null && node !== document.body; node = node.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(node).position)) return true
    return false
  }
  return [...document.querySelectorAll('[data-part]')].map((element) => {
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    const fixed = fixedOf(element)
    const svg = element.tagName.toLowerCase() === 'svg'
    return {
      name: element.getAttribute('data-part'),
      parent: element.parentElement?.closest('[data-part]')?.getAttribute('data-part') ?? null,
      hasChildParts: element.querySelector('[data-part]') !== null,
      svg,
      fixed,
      hidden: box.width === 0 || box.height === 0 || style.visibility === 'hidden',
      x: box.x + (fixed ? 0 : scrollX),
      y: box.y + (fixed ? 0 : scrollY),
      width: box.width,
      height: box.height,
      text: (element.innerText || element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50),
      style: pick(style, PROPS),
      tstyle: textStyle(element),
      fill: svg ? `${style.getPropertyValue('fill')} / ${style.getPropertyValue('stroke')}` : undefined,
    }
  })
}

/** The nearest named ancestor of `name` among `names` ("a/b/c" → "a/b", else "a"), or null for a top part. */
function parentName(name, names) {
  for (let cut = name.lastIndexOf('/'); cut > 0; cut = name.lastIndexOf('/', cut - 1)) {
    const candidate = name.slice(0, cut)
    if (names.has(candidate)) return candidate
  }
  return null
}

/**
 * Items for analyze.py, one per name on either side, concept order first: { name, level, opts, c, r }. A side without the name gets { missing }.
 * Level: a top part is a frame ('khung'), a part holding parts a block ('khối', compared as a box), any other an element ('phần tử'); an svg compares its colour.
 */
export function pairParts(conceptParts, realParts) {
  const byName = (parts) => new Map(parts.map((part) => [part.name, part]))
  const concept = byName(conceptParts)
  const real = byName(realParts)
  const names = [...concept.keys(), ...[...real.keys()].filter((name) => !concept.has(name))]
  const known = new Set(names)
  return names.map((name) => {
    const c = concept.get(name)
    const r = real.get(name)
    const parent = parentName(name, known)
    const holds = (c?.hasChildParts ?? false) || (r?.hasChildParts ?? false)
    const svg = (c?.svg ?? false) || (r?.svg ?? false)
    const level = parent === null ? 'khung' : holds ? 'khối' : 'phần tử'
    const opts = parent === null ? {} : { parent, ...(holds ? { box: true } : {}), ...(svg ? { icon: true } : {}) }
    return { name, level, opts, c: c ?? { missing: MISSING }, r: r ?? { missing: MISSING } }
  })
}

/** Cache key of one concept measurement: the concept, width and mode, and a hash of the concept file and of the code that measures it. */
export function conceptCacheKey({ concept, width, mode, html, code }) {
  const hash = createHash('sha256').update(html).update('\0').update(code).digest('hex').slice(0, 16)
  return `${concept}-${width}-${mode}-${hash}`
}
