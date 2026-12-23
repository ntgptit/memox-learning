// Text under a control (WP 24.2x): a control drawn over a line of text hides it. hit-overlap (scripts/verify-screen-phone.mjs) compares controls with
// controls only, so the description of an Alert running under its absolute AlertAction ("Thử lại" over "Không tải được. Thử lại sau ít phút." at
// 360 px) passed every check. Here every visible line of text (a Range's client rects of each text node) is compared with the drawn box of every
// visible control; a failure is an overlap over 1 px each way where, at its centre, the topmost element is the control.
// Left out: the part of a line its box clips (sr-only text, a line cut off). As hit-overlap does: the control's own text and the text of its <label>; controls or text under a modal (inert, aria-hidden) or hidden;
// a control in a fixed or sticky frame against text outside it (the page scrolls under the frame), or in an open popup (menu, listbox, dialog, popover)
// against text outside it (drawn over the page on purpose); text in svg; an empty, see-through link over
// the row whose text names it (it hides nothing).
// collectCoveredText runs in the page (page.evaluate); the rule is a pure function, so the unit tests cover it.

/** Runs in the page: [{ control, text, width, height }] for every line of text a control is drawn over. */
export function collectCoveredText() {
  const CONTROLS = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [role="checkbox"], [role="radio"], [role="switch"], [role="slider"]'
  const visible = (element) => {
    const rect = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0
  }
  // The owner of a text line is not asked for a box: a column squeezed to 0 px wide (overflow visible) still draws its words, one a line, outside its
  // empty box (the band of /notifications from 768 px). A box that clips its text is taken away by clipped() below.
  const shown = (element) => {
    const style = getComputedStyle(element)
    return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0
  }
  const reachable = (element) => element.closest('[inert], [aria-hidden="true"], [hidden]') === null
  const frameOf = (element) => {
    for (let node = element; node !== null && node !== document.body; node = node.parentElement) {
      const position = getComputedStyle(node).position
      if (position === 'fixed' || position === 'sticky') return node
    }
    return null
  }
  // An open popup (a menu, a listbox, a dialog, a popover) is drawn over the page on purpose: its controls are only compared with its own text (24.2y).
  const POPUPS = '[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], [role="tooltip"], [data-slot="popover-content"]'
  const layerOf = (element) => element.closest(POPUPS)
  const labelOf = (element) => (element.getAttribute('aria-label') || element.textContent || element.getAttribute('title') || element.tagName.toLowerCase()).trim().replace(/\s+/g, ' ').slice(0, 32)
  // A line (or a control) seen through the boxes that clip it (overflow other than visible on its element or an ancestor): a visually hidden heading (sr-only, a
  // 1 px box) or a line cut off by its box draws nothing there, though its Range still reports the full line.
  const clipped = (element, rect) => {
    let out = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
    for (let node = element; node !== null && node !== document.documentElement; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue
      const edge = node.getBoundingClientRect()
      out = { left: Math.max(out.left, edge.left), top: Math.max(out.top, edge.top), right: Math.min(out.right, edge.right), bottom: Math.min(out.bottom, edge.bottom) }
    }
    return out
  }
  // A row opened by one link laid over it (a second button in the row cannot sit inside the link): an empty link named by the row's text draws nothing.
  const seeThroughLink = (element) => {
    if (!element.matches('a[href][aria-labelledby]') || element.childNodes.length > 0) return false
    const style = getComputedStyle(element)
    return style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.backgroundImage === 'none' && style.backdropFilter === 'none'
      && ['::before', '::after'].every((pseudo) => ['none', 'normal'].includes(getComputedStyle(element, pseudo).content))
  }
  const controls = [...document.querySelectorAll(CONTROLS)]
    .filter((element) => reachable(element) && visible(element) && !seeThroughLink(element))
    .map((element) => ({ element, box: clipped(element.parentElement ?? element, element.getBoundingClientRect()), frame: frameOf(element), layer: layerOf(element), labels: [...(element.labels ?? [])] }))
    .filter(({ box }) => box.right - box.left > 1 && box.bottom - box.top > 1)
  const lines = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const owner = node.parentElement
    if (owner === null || node.textContent.trim() === '' || owner.closest('svg, script, style') !== null || !reachable(owner) || !shown(owner)) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    for (const whole of range.getClientRects()) {
      const rect = clipped(owner, whole)
      if (rect.right - rect.left > 1 && rect.bottom - rect.top > 1) lines.push({ node, owner, rect, frame: frameOf(owner), layer: layerOf(owner) })
    }
  }
  const pageX = window.scrollX
  const pageY = window.scrollY
  const covered = []
  const reported = new Set()
  for (const line of lines) {
    for (const control of controls) {
      const { element, box } = control
      if (element.contains(line.owner) || line.owner.contains(element) || control.frame !== line.frame || control.layer !== line.layer) continue
      if (control.labels.some((label) => label.contains(line.owner))) continue
      const left = Math.max(line.rect.left, box.left)
      const right = Math.min(line.rect.right, box.right)
      const top = Math.max(line.rect.top, box.top)
      const bottom = Math.min(line.rect.bottom, box.bottom)
      if (right - left <= 1 || bottom - top <= 1) continue
      const text = line.node.textContent.trim().replace(/\s+/g, ' ').slice(0, 48)
      const key = `${labelOf(element)}|${text}`
      if (reported.has(key)) continue
      // Who is drawn at the centre of the overlap. A fixed frame does not move when the page scrolls: ask where it is. Otherwise scroll the point into
      // the viewport (elementFromPoint sees the viewport only), then ask.
      const x = (left + right) / 2
      const y = (top + bottom) / 2
      let topmost
      if (control.frame !== null && getComputedStyle(control.frame).position === 'fixed') topmost = document.elementFromPoint(x, y)
      else {
        window.scrollTo(pageX + x - window.innerWidth / 2, pageY + y - window.innerHeight / 2)
        const dx = window.scrollX - pageX
        const dy = window.scrollY - pageY
        topmost = document.elementFromPoint(x - dx, y - dy)
        window.scrollTo(pageX, pageY)
      }
      if (topmost === null || !element.contains(topmost)) continue
      reported.add(key)
      covered.push({ control: labelOf(element), text, width: Math.round((right - left) * 10) / 10, height: Math.round((bottom - top) * 10) / 10 })
    }
  }
  return covered
}

/** The failures of a row: every line of text a control is drawn over. */
export function coveredTextFailures(row) {
  const covered = row.coveredText ?? []
  if (covered.length === 0) return []
  return [`${covered.length} text line(s) under a control (the control is drawn over the text): ${covered.slice(0, 3).map((one) => `"${one.control}" over "${one.text}" ${one.width}×${one.height}`).join('; ')}`]
}
