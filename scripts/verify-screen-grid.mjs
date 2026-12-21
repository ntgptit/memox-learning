// The 8 px grid check, measured by verify-screen at every checked width (owner 2026-12-10: "kẻ grid 8x trên màn hình đã hoàn thành để phát hiện các
// điểm lệch"; first run and its findings: docs/process/m24-2-shots/grid/). collectGridReport runs in the page (page.evaluate, self-contained) and returns
// raw measures; classifyGrid is pure, so the unit tests cover the rules. DESIGN.md has no "multiple of 8" rule: Tailwind's step is 4 px.
//
// Failures (DESIGN.md "Sàn chất lượng"):
//   A-odd  a box value off the 4 px scale and odd or fractional: padding, margin, gap, the height of a control, the size of an icon, a radius;
//   B      edges that almost line up (1–7 px apart): stacked siblings' left edges; the visible left edge (first text run, leading icon, or the border of a
//          surface) of blocks stacked less than 120 px apart on the same surface; the tops of two surfaces side by side that are not centred on one
//          line; the bottoms of two side-by-side multi-column grid card surfaces whose tops align; an icon whose centre is off the text of its row; two headings of one size side by side whose first lines start at different heights;
//   C      three or more consecutive siblings of one kind whose gaps differ by more than 1 px;
//   D      DESIGN rule 4: the gap between two stacked groups is less than twice the largest gap inside them.
// Warnings, never a failure: B-ext, the icon box of a back link heading a column off the column's edge (the drawn glyph is recorded, not judged). Counted only: A-half (2, 6,
// 10, 14… px: Tailwind's half steps) and off8 (on the 4 px scale, not on 8).
// Known deviations are exempt by name in GRID_EXEMPTIONS, each with its reference; nothing is exempt by a wide selector.
// Not measured: the inside of an svg (the svg box is an icon), rotated or scaled elements (a tilted object, a sheet drawn small), aria-hidden subtrees,
// position fixed/absolute in flow gaps, text-driven sizes (line height, the height of a text box).

/** B: edges this far apart (px, inclusive lower, exclusive upper) almost line up. */
export const NEAR_MIN = 1
export const NEAR_MAX = 8
/** C: gaps of a repeated run may differ by this much (sub-pixel rounding). */
export const REPEAT_TOLERANCE = 1
/** D: text lines closer than this are one block, not a group; equal gaps from this size up are one rhythm of nested sections. */
export const GROUP_MIN_INNER = 12
export const SECTION_RHYTHM = 40

/**
 * Known deviations (WBS 24.2, "Lệch so với concept gom cho một đợt soát chung"; Lead 2026-12-10). Each names what it matches; the classes come from the
 * element, so a radius of 13 elsewhere still fails.
 */
export const GRID_EXEMPTIONS = [
  // Not a link: a row or a logo that is a link takes rounded-2xl (24.2p); the side bar item of the admin site keeps 13 (index.css --radius-xl).
  { id: 'radius-xl-13', ref: 'kit.css .syl/.lic/.msh: ô icon 44 bo 13 (--radius-xl, index.css); mục menu bên của admin', matches: (entry) => entry.property === 'radius' && entry.value === 13 && /(^|\s|:)rounded-xl(\s|$)/.test(entry.cls ?? '') && (entry.tag !== 'a' || /^sidebar/.test(entry.own ?? '')) },
  { id: 'switch-thumb-inset', ref: 'DESIGN.md: Switch rãnh 46×28, thumb 22 cách mép 3', matches: (entry) => entry.own === 'switch' && /^padding/.test(entry.property ?? '') && entry.value === 3 },
]

/** Where a value sits on the scale: 'zero', 'hairline' (1 px), 'on8', 'off8' (on 4, not 8), 'A-half' (2, 6, 10…) or 'A-odd' (odd or fractional). */
export function scaleOf(value) {
  const size = Math.abs(value)
  if (size < 0.01) return 'zero'
  if (Math.abs(size - Math.round(size)) > 0.05) return 'A-odd'
  const whole = Math.round(size)
  if (whole % 8 === 0) return 'on8'
  if (whole % 4 === 0) return 'off8'
  if (whole % 2 === 0) return 'A-half'
  return whole === 1 ? 'hairline' : 'A-odd'
}

const near = (delta) => delta >= NEAR_MIN && delta < NEAR_MAX

/** One raw entry of collectGridReport → its kind ('A-odd', 'A-half', 'B', 'B-ext', 'C', 'D') or null when it passes. */
export function gridKind(entry) {
  switch (entry.rule) {
    case 'value': {
      const kind = scaleOf(entry.value)
      if (kind === 'A-odd') return 'A-odd'
      return kind === 'A-half' && entry.property !== 'radius' ? 'A-half' : null
    }
    case 'stack-left':
    case 'ink-left':
    case 'heading-top':
    case 'icon-centre':
      return near(entry.delta) ? 'B' : null
    case 'row-top':
      return near(entry.delta) && entry.centreDelta >= NEAR_MIN ? 'B' : null
    case 'card-row-bottom':
      return entry.delta >= NEAR_MIN ? 'B' : null
    case 'repeat':
      return entry.gaps.length >= 2 && Math.max(...entry.gaps) - Math.min(...entry.gaps) > REPEAT_TOLERANCE ? 'C' : null
    case 'groups': {
      if (entry.outer < 1 || entry.inner < GROUP_MIN_INNER) return null
      if (entry.inner >= SECTION_RHYTHM && Math.abs(entry.inner - entry.outer) < 0.5) return null
      return entry.outer < 2 * entry.inner ? 'D' : null
    }
    case 'back':
      // By the icon's box (Lead 2026-12-10): a lucide chevron draws inside its box, so its stroke sits a few px in even when the box is on the column.
      return Math.abs(entry.boxDelta) >= NEAR_MIN ? 'B-ext' : null
    default:
      return null
  }
}

const FAILING = new Set(['A-odd', 'B', 'C', 'D'])

/** { failures, warnings, halves, off8, exempt }: failures A-odd, B, C, D; warnings B-ext; A-half entries counted; exempt entries with their exemption id. */
export function classifyGrid(report) {
  const failures = []
  const warnings = []
  const halves = []
  const exempt = []
  for (const entry of report?.entries ?? []) {
    const kind = gridKind(entry)
    if (kind === null) continue
    const exemption = GRID_EXEMPTIONS.find((rule) => rule.matches(entry))
    if (exemption) exempt.push({ ...entry, kind, exemption: exemption.id })
    else if (FAILING.has(kind)) failures.push({ ...entry, kind })
    else if (kind === 'B-ext') warnings.push({ ...entry, kind })
    else halves.push({ ...entry, kind })
  }
  return { failures, warnings, halves, off8: report?.off8 ?? 0, exempt }
}

const r1 = (value) => Math.round(value * 10) / 10

/** One line for a finding: kind, measure and where. */
export function describeGrid(entry) {
  const where = `${entry.tag}${entry.part ? ` part=${entry.part}` : ''}${entry.own ? ` slot=${entry.own}` : ''}${entry.text ? ` "${entry.text.slice(0, 24)}"` : ''}`
  switch (entry.rule) {
    case 'value': return `${entry.kind} ${entry.property} ${entry.value} px at ${where}`
    case 'repeat': return `C gaps ${[...new Set(entry.gaps.map(r1))].join(' / ')} px between repeated ${entry.child} at ${where}`
    case 'groups': return `D groups ${r1(entry.outer)} px apart, ${r1(entry.inner)} px inside (rule 4) at ${where}`
    case 'back': return `B-ext back-link icon box ${r1(entry.boxDelta)} px, glyph ${r1(entry.glyphDelta)} px off the column at ${where}`
    default: return `B ${entry.rule} ${r1(entry.delta)} px from ${entry.other ?? 'its neighbour'} at ${where}`
  }
}

/** The row's grid failures, worded for the report (empty for a row without the measure). */
export function gridFailures(row) {
  const failures = row.gridFailures ?? []
  return failures.length === 0 ? [] : [`${failures.length} grid misalignment(s): ${failures.slice(0, 4).map(describeGrid).join('; ')}`]
}

/** The row's grid warnings, worded for the report. */
export function gridWarnings(row) {
  const warnings = row.gridWarnings ?? []
  return warnings.length === 0 ? [] : [`${warnings.length} back-link icon(s) off the column: ${warnings.slice(0, 3).map(describeGrid).join('; ')}`]
}

/** Runs in the page: { entries, off8 }. Each entry { rule, tag, text, own, part, cls, box, … } with the raw measure of its rule. Self-contained. */
export function collectGridReport() {
  const SKIP = '#__grid_overlay, [aria-hidden="true"], #__verify_probe'
  const CONTROL = 'button, [role="button"], input:not([type="checkbox"]):not([type="radio"]), select, [data-slot="badge"], [data-slot="avatar"], [data-slot="switch"], [data-slot="checkbox"], [data-slot="toggle"], [data-slot="tabs-trigger"], [data-slot="select-trigger"]'
  const r1 = (value) => Math.round(value * 10) / 10
  const tilted = (element) => {
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node)
      // Tailwind 4 writes rotate-* and scale-* to the individual properties, not to transform.
      if (style.rotate && style.rotate !== 'none' && parseFloat(style.rotate) !== 0) return true
      if (style.scale && style.scale !== 'none' && style.scale.split(' ').some((value) => Math.abs(parseFloat(value) - 1) > 0.001)) return true
      const matrix = /matrix\(([^)]+)\)/.exec(style.transform)
      if (matrix) {
        const [a, b] = matrix[1].split(',').map(Number)
        if (Math.abs(b) > 0.001 || Math.abs(a - 1) > 0.001) return true
      }
    }
    return false
  }
  const describe = (element) => {
    const text = (element.getAttribute('aria-label') || element.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)
    const rect = element.getBoundingClientRect()
    return { tag: element.tagName.toLowerCase(), text, own: element.getAttribute('data-slot') || '', part: element.closest('[data-part]')?.getAttribute('data-part') || '', cls: (element.getAttribute('class') || '').slice(0, 240),
      box: { x: r1(rect.left + scrollX), y: r1(rect.top + scrollY), w: r1(rect.width), h: r1(rect.height) } }
  }
  const short = (element) => { const d = describe(element); return `${d.tag} "${d.text.slice(0, 20)}"` }
  const shown = (rect, style) => rect.width > 1 && rect.height > 1 && style.visibility !== 'hidden' && Number(style.opacity) > 0 && style.display !== 'contents'
  const autoMargin = (element) => /(^|\s|:)-?m[lrxytbse]?-auto(\s|$)/.test(element.getAttribute('class') || '')
  // A surface shows an edge: a border with a visible colour, a background or a shadow (a ghost button's transparent border is not one).
  const clear = (colour) => /^(transparent|rgba\(.*,\s*0\)|oklab\(.*\/\s*0\)|oklch\(.*\/\s*0\)|color\(.*\/\s*0\))$/.test(colour)
  const surface = (style) => (style.borderTopStyle !== 'none' && parseFloat(style.borderTopWidth) > 0 && !clear(style.borderTopColor)) || !clear(style.backgroundColor) || style.boxShadow !== 'none'
  const entries = []
  let off8 = 0
  const add = (rule, element, extra) => entries.push({ rule, ...describe(element), ...extra })

  // Text kept for screen readers (sr-only: a 1 px box, overflow hidden and clipped) overflows that box, so its own rect looks shown. Nobody sees it.
  const clippedAway = new Map()
  const hiddenByClip = (element) => {
    if (!element || element === document.body) return false
    if (clippedAway.has(element)) return clippedAway.get(element)
    const style = getComputedStyle(element)
    const rect = element.getBoundingClientRect()
    const clipped = (style.clipPath !== 'none' || style.clip !== 'auto' || style.overflow === 'hidden') && rect.width <= 1 && rect.height <= 1
    const result = clipped || hiddenByClip(element.parentElement)
    clippedAway.set(element, result)
    return result
  }
  const visible = []
  for (const element of document.querySelectorAll('body *')) {
    if (element.closest(SKIP) || (element.closest('svg') && element.tagName.toLowerCase() !== 'svg')) continue
    const style = getComputedStyle(element)
    const rect = element.getBoundingClientRect()
    if (!shown(rect, style) || tilted(element) || hiddenByClip(element)) continue
    visible.push({ element, style, rect })
  }

  // A: the values of every visible box.
  for (const { element, style, rect } of visible) {
    const values = []
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
      values.push([`padding-${side.toLowerCase()}`, parseFloat(style[`padding${side}`])])
      // A margin over 64 px is an auto margin resolved to the free space, not a step of the scale.
      const margin = parseFloat(style[`margin${side}`])
      if (style.position !== 'fixed' && !autoMargin(element) && Math.abs(margin) <= 64) values.push([`margin-${side.toLowerCase()}`, margin])
    }
    // The gap that applies (two children or more): the main axis of a flex box (both when it wraps), both axes of a grid.
    const flex = /flex/.test(style.display)
    const grid = /grid/.test(style.display)
    const column = /column/.test(style.flexDirection)
    const wraps = style.flexWrap !== 'nowrap'
    if (element.children.length >= 2) {
      if ((grid || (flex && (column || wraps))) && style.rowGap !== 'normal') values.push(['row-gap', parseFloat(style.rowGap)])
      if ((grid || (flex && (!column || wraps))) && style.columnGap !== 'normal') values.push(['column-gap', parseFloat(style.columnGap)])
    }
    const tag = element.tagName.toLowerCase()
    if (tag === 'svg' || tag === 'img') {
      if (!element.closest('[data-object]') && rect.width <= 64) values.push(['icon-width', rect.width], ['icon-height', rect.height])
    } else if (element.matches(CONTROL) && rect.height <= 64 && !/collapsible|accordion|tile|row/.test(`${element.getAttribute('data-slot')} ${element.getAttribute('data-size') || ''}`)) {
      values.push(['control-height', rect.height])
    }
    const radius = parseFloat(style.borderTopLeftRadius)
    if (radius > 0 && radius < 999 && Math.abs(radius - rect.height / 2) > 0.5 && Math.abs(radius - rect.width / 2) > 0.5) values.push(['radius', radius])
    const seen = new Set()
    for (const [property, value] of values) {
      if (!Number.isFinite(value)) continue
      const size = Math.abs(value)
      const whole = Math.abs(size - Math.round(size)) <= 0.05
      if (size < 0.01 || (whole && Math.round(size) % 8 === 0)) continue
      if (whole && Math.round(size) % 4 === 0) { off8 += 1; continue }
      const key = `${property.replace(/-(top|right|bottom|left)$/, '')}:${r1(value)}`
      if (seen.has(key)) continue
      seen.add(key)
      add('value', element, { property, value: r1(value) })
    }
  }

  // B, C, D: the children in flow of one parent.
  const inFlow = new Map()
  for (const item of visible) {
    if (item.style.position === 'absolute' || item.style.position === 'fixed' || !item.element.parentElement) continue
    if (!inFlow.has(item.element.parentElement)) inFlow.set(item.element.parentElement, [])
    inFlow.get(item.element.parentElement).push(item)
  }
  // Padding a box draws into the gaps around it with a negative margin is not part of the box as seen: a dialog body (-my-1 py-1, so a focus ring at
  // its edge is not cut) shows the gap plus that padding to its neighbours (review round 1 of 26.3, N1b). Only padding under a negative margin counts;
  // a textarea's own padding is inside the field (the whole-site comparison of round 1).
  const contentEdges = (item) => {
    const into = (margin, padding) => Math.max(0, Math.min(-parseFloat(margin), parseFloat(padding)))
    return { top: item.rect.top + into(item.style.marginTop, item.style.paddingTop), bottom: item.rect.bottom - into(item.style.marginBottom, item.style.paddingBottom) }
  }
  const stackGaps = (items) => items.slice(1).map((item, index) => contentEdges(item).top - contentEdges(items[index]).bottom)
  // A wrapper whose children are groups themselves is looked through: its inner gap is the one of those groups. A scroll box with one child in flow
  // (the body of a dialog, DialogBody, around its column) adds no grouping of its own: the look-through passes through it and the one-child boxes in
  // it, at the parent that holds it as well as inside a wrapper, so a dialog is measured as it was before it had a body (M26 26.3, review round 1,
  // N1a). Only a scroll box starts the passage: other one-child boxes are measured as before (N1: the whole-site comparison).
  const through = (item) => {
    if (!/auto|scroll/.test(item.style.overflowY)) return item
    let current = item
    for (let hop = 0; hop < 3 && !surface(current.style) && (inFlow.get(current.element)?.length ?? 0) === 1; hop += 1) current = inFlow.get(current.element)[0]
    return current
  }
  const groupLike = (item) => !surface(item.style) && !surface(through(item).style) && (inFlow.get(through(item).element)?.length ?? 0) >= 2
  for (const [parent, children] of inFlow) {
    if (children.length < 2) continue
    const readingProse = parent.matches('[data-reading-text]')
    const parentStyle = getComputedStyle(parent)
    const sorted = [...children].sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left)
    for (let index = 1; index < sorted.length; index += 1) {
      const a = sorted[index - 1]
      const b = sorted[index]
      const overlap = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top)
      const inRow = overlap > 0.5 * Math.min(a.rect.height, b.rect.height)
      if (!inRow && overlap <= 0) {
        if (readingProse && a.style.display === 'inline' && b.style.display === 'inline') continue
        const delta = Math.abs(a.rect.left - b.rect.left)
        const centred = Math.abs((a.rect.left + a.rect.right) / 2 - (b.rect.left + b.rect.right) / 2) <= 1
        if (delta >= 0.5 && delta < 8 && !centred) add('stack-left', b.element, { delta: r1(delta), other: short(a.element) })
      }
      if (inRow) {
        const top = Math.abs(a.rect.top - b.rect.top)
        const bottom = Math.abs(a.rect.bottom - b.rect.bottom)
        const centre = Math.abs((a.rect.top + a.rect.bottom) / 2 - (b.rect.top + b.rect.bottom) / 2)
        const icon = (item) => ['svg', 'img'].includes(item.element.tagName.toLowerCase())
        if (surface(a.style) && surface(b.style) && top >= 0.5 && top < 8 && bottom >= 0.5) add('row-top', b.element, { delta: r1(top), centreDelta: r1(centre), other: short(a.element) })
        else if ((icon(a) || icon(b)) && centre >= 0.5 && centre < 8 && !/start|baseline/.test(parentStyle.alignItems)) add('icon-centre', icon(a) ? a.element : b.element, { delta: r1(centre), other: short(icon(a) ? b.element : a.element) })
      }
    }
    // B (multi-column grid cards side by side): when two columns in the same row each hold one primary card surface whose tops align, their bottoms must align.
    if (/grid/.test(parentStyle.display) && parentStyle.gridTemplateColumns.trim().split(/\s+/).length >= 2) {
      const primaryCardOf = (cell) => {
        if (surface(cell.style) && cell.rect.width >= 200 && cell.rect.height >= 80) return cell
        const wide = visible.filter((item) => cell.element.contains(item.element) && item.element !== cell.element && surface(item.style) && item.rect.width >= Math.max(200, cell.rect.width * 0.6) && item.rect.height >= 80)
        const roots = wide.filter((item) => !wide.some((other) => other.element !== item.element && other.element.contains(item.element)))
        return roots.length === 1 ? roots[0] : null
      }
      for (let index = 1; index < sorted.length; index += 1) {
        const a = sorted[index - 1]
        const b = sorted[index]
        if (Math.abs(a.rect.top - b.rect.top) > 1 || Math.min(a.rect.right, b.rect.right) > Math.max(a.rect.left, b.rect.left)) continue
        const cardA = primaryCardOf(a)
        const cardB = primaryCardOf(b)
        if (!cardA || !cardB) continue
        if (Math.abs(cardA.rect.top - cardB.rect.top) <= 2 && Math.abs(cardA.rect.bottom - cardB.rect.bottom) >= 1) {
          add('card-row-bottom', cardB.element, { delta: r1(Math.abs(cardA.rect.bottom - cardB.rect.bottom)), other: short(cardA.element) })
        }
      }
    }
    // C: runs of consecutive siblings (DOM order) with one tag and data-slot and mostly the same classes (a state class such as the active one does not
    // break the run; a header, a rule and a question that happen to be three divs do not make one). Gaps per axis.
    const tokens = (element) => new Set((element.getAttribute('class') || '').split(/\s+/).filter(Boolean))
    const alike = (a, b) => {
      const [x, y] = [tokens(a), tokens(b)]
      const union = new Set([...x, ...y]).size
      return union === 0 || [...x].filter((token) => y.has(token)).length / union >= 0.6
    }
    const runs = []
    for (const item of children) {
      const signature = `${item.element.tagName}|${item.element.getAttribute('data-slot') || ''}`
      const last = runs.at(-1)
      if (last && last.signature === signature && last.items.at(-1).element.nextElementSibling === item.element && alike(last.items[0].element, item.element)) last.items.push(item)
      else runs.push({ signature, items: [item] })
    }
    for (const { items } of runs) {
      if (items.length < 3) continue
      const across = []
      const down = []
      for (let index = 1; index < items.length; index += 1) {
        if (autoMargin(items[index - 1].element) || autoMargin(items[index].element)) continue
        const a = items[index - 1].rect
        const b = items[index].rect
        if (Math.abs(a.top - b.top) < 1) across.push(b.left - a.right)
        else if (b.top >= a.bottom - 0.5) down.push(b.top - a.bottom)
      }
      for (const gaps of [across, down]) if (gaps.length >= 2) add('repeat', parent, { gaps: gaps.map(r1), child: items[0].element.tagName.toLowerCase() })
    }
    // D: stacked children that are all groups (not surfaces, two boxes or more in flow).
    if (/flex/.test(parentStyle.display) && !/column/.test(parentStyle.flexDirection)) continue
    const groups = sorted.filter(groupLike)
    if (groups.length < 2 || groups.length !== sorted.length) continue
    const outer = stackGaps(sorted).filter((gap) => gap >= 0)
    if (outer.length === 0) continue
    const innerGap = (element, depth) => {
      const kids = [...(inFlow.get(element) ?? [])].sort((a, b) => a.rect.top - b.rect.top)
      if (kids.length < 2 || !kids.every((kid, index) => index === 0 || kid.rect.top >= kids[index - 1].rect.bottom - 0.5)) return 0
      const wrapper = depth < 3 && kids.every(groupLike)
      return wrapper ? Math.max(0, ...kids.map((kid) => innerGap(through(kid).element, depth + 1))) : Math.max(0, ...stackGaps(kids))
    }
    add('groups', parent, { outer: r1(Math.min(...outer)), inner: r1(Math.max(...groups.map((item) => innerGap(through(item).element, 0)))) })
  }

  // B (visible edge): the first text run, or a leading icon; a surface's border box.
  const inkLeft = (element, rect, style) => {
    if (surface(style) || element.matches('input, textarea, select, svg, img')) return rect.left
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeType === 1) {
        const box = ['svg', 'img'].includes(node.tagName.toLowerCase()) ? node.getBoundingClientRect() : null
        if (box && box.width > 1 && box.height > 1) return box.left
        continue
      }
      if (node.textContent.trim() === '') continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const first = range.getClientRects()[0]
      if (first) return first.left
    }
    return null
  }
  const rowLike = (style) => /flex/.test(style.display) && !/column/.test(style.flexDirection)
  // Edges are compared only between elements on one surface (a row inside a bordered card is inset by the border).
  const surfaceOf = (element) => {
    for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) if (surface(getComputedStyle(node))) return node
    return document.body
  }
  const firstInFlow = (parent) => [...parent.children].find((child) => getComputedStyle(child).position !== 'absolute' && child.getBoundingClientRect().width > 0)
  const leading = (element) => {
    for (let node = element, depth = 0; node.parentElement && node.parentElement !== document.body && depth < 8; node = node.parentElement, depth += 1) {
      const parent = node.parentElement
      const parentStyle = getComputedStyle(parent)
      if (rowLike(parentStyle) && firstInFlow(parent) !== node) return false
      const contentLeft = parent.getBoundingClientRect().left + parseFloat(parentStyle.borderLeftWidth) + parseFloat(parentStyle.paddingLeft)
      if (node.getBoundingClientRect().left - parseFloat(getComputedStyle(node).marginLeft) - contentLeft > 0.5) return false
      if (surface(parentStyle)) return true
    }
    return true
  }
  const inks = []
  for (const { element, style, rect } of visible) {
    if (style.position === 'fixed' || element.closest('nav, [role="tablist"], [data-slot="tab-bar"], header')) continue
    const ownText = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim() !== '')
    const block = element.matches('h1, h2, h3, h4, h5, h6, p, label, input, textarea') || (surface(style) && rect.width >= 120) || (ownText && style.display !== 'inline')
    if (!block || style.textAlign === 'center' || style.justifyContent === 'center' || rect.width > innerWidth - 2) continue
    const parentStyle = element.parentElement ? getComputedStyle(element.parentElement) : null
    // Text inside a control is placed by the control; text centred or set right by its parent has no left column.
    if (element.parentElement?.closest('button, [data-slot="badge"], [data-slot="button"]') && !surface(style)) continue
    if (parentStyle && ((/center|end|right/.test(parentStyle.justifyContent) && rowLike(parentStyle)) || /center/.test(parentStyle.justifyItems) || /right|end|center/.test(parentStyle.textAlign) || /right|end/.test(style.textAlign))) continue
    // Only an element that starts its line: one placed after a sibling in a flex row, or set right or centred in its parent's box (a score at the end
    // of a row), has no column to share. Its left edge is its parent's content edge.
    // Checked up the tree to the first surface: a score whose wrapper is pushed to the end of its row has no column either.
    if (!leading(element)) continue
    // The field inside an input group: the group's border is the visible edge.
    if (element.matches('input, textarea') && element.closest('[data-slot="input-group"]')) continue
    const left = inkLeft(element, rect, style)
    if (left !== null) inks.push({ element, rect, left, style, on: surfaceOf(element) })
  }
  const reported = new Set()
  for (const a of inks) {
    for (const b of inks) {
      if (b.rect.top < a.rect.bottom - 0.5 || b.rect.top - a.rect.bottom > 120 || a.on !== b.on) continue
      if (a.element.contains(b.element) || b.element.contains(a.element) || reported.has(b.element)) continue
      const delta = Math.abs(a.left - b.left)
      if (delta < 0.5 || delta >= 8) continue
      reported.add(b.element)
      add('ink-left', b.element, { delta: r1(delta), other: short(a.element) })
    }
  }
  // B (headings side by side): same size, no horizontal overlap, first lines at different heights.
  const firstLineTop = (element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.textContent.trim() === '') continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const first = range.getClientRects()[0]
      if (first) return first.top
    }
    return null
  }
  const headings = inks.filter((item) => item.element.matches('h1, h2, h3, h4, h5, h6, [role="heading"]'))
  for (let i = 0; i < headings.length; i += 1) {
    for (let j = i + 1; j < headings.length; j += 1) {
      const [a, b] = [headings[i], headings[j]]
      if (a.style.fontSize !== b.style.fontSize || Math.min(a.rect.right, b.rect.right) > Math.max(a.rect.left, b.rect.left)) continue
      const [ta, tb] = [firstLineTop(a.element), firstLineTop(b.element)]
      if (ta !== null && tb !== null && Math.abs(ta - tb) >= 0.5 && Math.abs(ta - tb) < 8) add('heading-top', b.element, { delta: r1(Math.abs(ta - tb)), other: short(a.element) })
    }
  }
  // B-ext: a back link (a leading left chevron or arrow, a short text) heading a column; its icon box and drawn glyph against the next block below.
  const glyphLeft = (svg) => {
    const rect = svg.getBoundingClientRect()
    const viewBox = svg.viewBox?.baseVal
    let minX = Infinity
    for (const shape of svg.querySelectorAll('path, line, polyline, polygon, circle, rect, ellipse')) {
      try { minX = Math.min(minX, shape.getBBox().x) } catch { /* not rendered */ }
    }
    return !viewBox || viewBox.width === 0 || minX === Infinity ? rect.left : rect.left + ((minX - viewBox.x) * rect.width) / viewBox.width
  }
  const edges = [...inks, ...visible.filter((item) => surface(item.style) && item.rect.width >= 40 && item.style.position !== 'fixed').map((item) => ({ ...item, left: item.rect.left, on: surfaceOf(item.element) }))]
  for (const { element, style, rect } of visible) {
    if (!element.matches('a, button') || surface(style) || style.position === 'fixed' || element.closest('header, nav, [data-slot="tab-bar"], [role="dialog"]')) continue
    const svg = [...element.querySelectorAll('svg')].find((icon) => icon.getBoundingClientRect().width > 1)
    if (!svg || !/lucide-(chevron|arrow)-left/.test(svg.getAttribute('class') || '') || (element.textContent || '').trim().length > 40) continue
    const icon = svg.getBoundingClientRect()
    if (icon.left - rect.left > 24) continue
    const on = surfaceOf(element)
    const below = edges.filter((item) => item.element !== element && !element.contains(item.element) && !item.element.contains(element) && item.rect.top >= rect.bottom - 0.5 && item.rect.top - rect.bottom <= 120 && item.on === on && Math.abs(item.left - rect.left) < 32)
      .sort((a, b) => a.rect.top - b.rect.top)[0]
    if (below) add('back', element, { boxDelta: r1(icon.left - below.left), glyphDelta: r1(glyphLeft(svg) - below.left), other: short(below.element) })
  }
  return { entries, off8 }
}

/** Runs in the page: grid lines every 8 px (faint) and 32 px (strong) over the viewport, and numbered outlines at `marks` ({ x, y, w, h, n }, page px). */
export function drawGridOverlay({ marks = [] } = {}) {
  document.getElementById('__grid_overlay')?.remove()
  const layer = document.createElement('div')
  layer.id = '__grid_overlay'
  layer.setAttribute('aria-hidden', 'true')
  const fine = 'rgba(236, 72, 153, 0.18)'
  const strong = 'rgba(14, 165, 233, 0.55)'
  Object.assign(layer.style, {
    position: 'fixed', inset: '0', zIndex: '2147483647', pointerEvents: 'none',
    backgroundImage: `linear-gradient(to right, ${strong} 1px, transparent 1px), linear-gradient(to bottom, ${strong} 1px, transparent 1px), linear-gradient(to right, ${fine} 1px, transparent 1px), linear-gradient(to bottom, ${fine} 1px, transparent 1px)`,
    backgroundSize: '32px 32px, 32px 32px, 8px 8px, 8px 8px',
  })
  for (const mark of marks) {
    const outline = document.createElement('div')
    Object.assign(outline.style, { position: 'absolute', left: `${mark.x - scrollX}px`, top: `${mark.y - scrollY}px`, width: `${mark.w}px`, height: `${mark.h}px`, outline: '1.5px solid rgba(220, 38, 38, 0.9)' })
    const tag = document.createElement('span')
    tag.textContent = String(mark.n)
    Object.assign(tag.style, { position: 'absolute', left: '0', top: '-14px', font: '600 11px/14px monospace', color: '#fff', background: 'rgba(220, 38, 38, 0.9)', padding: '0 3px' })
    outline.append(tag)
    layer.append(outline)
  }
  document.body.append(layer)
}

/** Runs in the page: removes the overlay. */
export function removeGridOverlay() {
  document.getElementById('__grid_overlay')?.remove()
}
