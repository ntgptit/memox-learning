// Line breaks and cut text, measured by verify-screen at every checked width (24.2k; defect 2026-12-10-responsive-text-wraps-unchecked-between-360-and-1440;
// owner 2026-12-10: "nếu cứ xuống dòng bừa bãi thì không được", "làm cho nhiều thành phần phải cắt hay xuống dòng"). From the Lead's probe
// (docs/process/m24-2-shots/responsive/wrap-probe.mjs). collectWrapReport runs in the page (page.evaluate, self-contained); the rules are pure
// functions so the unit tests cover them.
//
// Failures (DESIGN.md "Sàn chất lượng": no broken lines, no cut text in a control):
//   control-wraps       the text of a small control (button, chip, badge, tab, toggle, label, short link; not a Button of size row or tile) runs over two lines;
//   control-cut         the text of such a control, or of a chip on an object (data-chip), is cut (ellipsis or clipped wider than its box);
//   object-word-cut     a word on an object (data-object) of at most 12 characters is cut;
//   heading-orphan      a heading (h1–h6, type-display/title/heading/item) leaves one word alone on its last line;
//   short-heading-wraps a heading of at most 40 characters breaks at all (the title of a row is text, not a heading);
//   bad-break           a line starts with closing punctuation or %, or the line before ends with an opening one or a hyphen;
//   split-word          one word is split over two lines;
//   orphan              a block of at most 3 lines leaves one word alone on its last line;
//   placeholder-cut     the placeholder of an empty, visible input or textarea is wider than the room for text (its box less its padding; an icon in
//                       an input group sits outside the input, a padded-in icon is part of the padding). Measured with canvas measureText in the
//                       field's computed font (Reviewer 24.2l: "Tìm theo tên trung tâm hoặc hiệu trưởng" needed 314 px in 125 at 360).
// Warnings: an orphan in a longer paragraph; a free name cut on purpose with an ellipsis (a deck name, a long word on a cover, the value of a Select);
// name-wraps: a heading
// that is a name a user typed (a person, an organisation, a class), marked `data-free-name` on the element or an ancestor, breaks without an orphan
// (Lead 2026-12-10, 24.2l: an admin must read the whole name to know the person, so it is not cut; it wraps, balanced). heading-orphan and split-word stay
// failures on such a name. Only a name a user typed carries the mark, never a title the app wrote. A link holding only such a name (the name column of
// an admin table) is read the same way, not as a control (Lead 24.2l).
// A line-clamped block whose text fits its width (it is only taller than its clamp) is a clamp doing its job, not a cut: not reported.

export const SHORT_HEADING_CHARS = 40
export const SHORT_BLOCK_LINES = 3
/** A word on an object this short is never cut (24.2k: a deck cover's word of up to 12 characters fits from 360 to 1920). */
export const OBJECT_WORD_MAX_CHARS = 12
/** A link taller than this is a card or a row, not a small control. */
export const CONTROL_LINK_MAX_PX = 72

/** Runs in the page: { wraps: [...], cuts: [...] }, each entry { kind, text, where, ... }. */
export function collectWrapReport() {
  const CONTROL = 'button, [role=tab], [role=menuitem], [role=option], [data-slot=badge], [data-slot=toggle], [data-slot=toggle-group-item], [data-slot=tabs-trigger], [data-slot=select-trigger], label, th, a'
  const LINK_MAX = 72
  const label = (el) => {
    const part = el.closest('[data-part]')?.getAttribute('data-part')
    const slot = el.closest('[data-slot]')?.getAttribute('data-slot')
    return [el.tagName.toLowerCase(), part && `part=${part}`, slot && `slot=${slot}`].filter(Boolean).join(' ')
  }
  const smallControl = (el) => {
    const control = el?.closest(CONTROL)
    if (!control) return null
    if (control.tagName === 'A' && control.getBoundingClientRect().height > LINK_MAX) return null
    // A Button of size row (a whole settings or notification row) or tile (a game answer) holds text that may wrap, like a row.
    if (/^(row|tile)$/.test(control.getAttribute('data-size') ?? '')) return null
    return control
  }
  const inline = (display) => display.startsWith('inline')
  const blockOf = (el) => {
    let current = el
    while (current && current !== document.body && inline(getComputedStyle(current).display)) current = current.parentElement
    return current
  }
  const blocks = new Map()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (!node.textContent.trim()) continue
    const parent = node.parentElement
    if (!parent || parent.closest('script, style, svg, [aria-hidden=true], .sr-only, #__verify_probe')) continue
    const style = getComputedStyle(parent)
    if (style.visibility === 'hidden' || style.display === 'none' || (style.position === 'absolute' && parent.getBoundingClientRect().width <= 1)) continue
    const block = blockOf(parent)
    if (!blocks.has(block)) blocks.set(block, [])
    blocks.get(block).push(node)
  }
  const wordsOf = (nodes) => {
    const list = []
    for (const node of nodes) {
      const re = /\S+/g
      let match
      while ((match = re.exec(node.textContent))) {
        const range = document.createRange()
        range.setStart(node, match.index)
        range.setEnd(node, match.index + match[0].length)
        const rects = [...range.getClientRects()].filter((rect) => rect.width > 0)
        if (rects.length > 0) list.push({ word: match[0], rects, node })
      }
    }
    return list
  }
  const linesOf = (list) => {
    const lines = []
    for (const word of list) {
      const rect = word.rects[0]
      const mid = (rect.top + rect.bottom) / 2
      const line = lines.find((candidate) => Math.abs(candidate.mid - mid) < Math.max(4, rect.height / 2))
      if (line) line.words.push(word)
      else lines.push({ mid, words: [word] })
    }
    lines.sort((a, b) => a.mid - b.mid)
    for (const line of lines) line.words.sort((a, b) => a.rects[0].left - b.rects[0].left)
    return lines
  }
  // A link that is only a typed name (data-free-name: a person or an organisation in a table) is read as a name, not a control: its wrap is name-wraps
  // (a warning), its orphan stays a failure (Lead 24.2l: at 1024 the name column wraps so the table fits). A button, badge or tab never gets this.
  // A label whose whole text is such a name (the tag of a checkbox: FieldLabel > span[data-free-name], M26 26.10, UI-A-008) is read the same way.
  // An option of a picker holding a typed name over other text (the account picker: name, then e-mail; 2026-12-15) wraps the name so it is read in
  // full, as a Select item does (24.2z): the words of that name are read as a name, the rest of the option is still held to the control rule.
  const inOptionName = (control, node) => control.matches('[role=option]') && node.parentElement?.closest('[data-free-name]') !== null && control.contains(node.parentElement.closest('[data-free-name]'))
  const freeLink = (control) => {
    if (control.tagName !== 'A' && control.tagName !== 'LABEL') return false
    if (control.closest('[data-free-name]') !== null) return true
    const name = control.querySelector('[data-free-name]')
    return name !== null && name.textContent.trim() === control.textContent.trim()
  }
  const wraps = []
  const seenControls = new Set()
  for (const [block, nodes] of blocks) {
    const box = block.getBoundingClientRect()
    if (box.width <= 4 || box.height <= 4) continue
    const style = getComputedStyle(block)
    if (style.textOverflow === 'ellipsis' || (style.webkitLineClamp !== 'none' && style.webkitLineClamp !== '')) continue
    const list = wordsOf(nodes)
    if (list.length === 0) continue
    for (const word of list) {
      if (new Set(word.rects.map((rect) => Math.round(rect.top))).size > 1) wraps.push({ kind: 'split-word', text: word.word, where: label(block), boxW: Math.round(box.width) })
    }
    for (const word of list) {
      const control = smallControl(word.node.parentElement)
      if (!control || seenControls.has(control) || freeLink(control) || inOptionName(control, word.node)) continue
      seenControls.add(control)
      const own = list.filter((other) => control.contains(other.node) && !inOptionName(control, other.node))
      const lines = linesOf(own)
      if (lines.length > 1) wraps.push({ kind: 'control-wraps', text: own.map((other) => other.word).join(' ').slice(0, 90), lines: lines.length, last: lines.at(-1).words.map((other) => other.word).join(' '), where: label(control), boxW: Math.round(control.getBoundingClientRect().width) })
    }
    const lines = linesOf(list)
    if (lines.length < 2) continue
    if (list.every((word) => { const control = smallControl(word.node.parentElement); return control !== null && !freeLink(control) && !inOptionName(control, word.node) })) continue
    // The title of a row (type-item inside a Button of size row, or inside a link taller than a control) is free text of the row, held to the orphan
    // rule of text, not to the short-heading rule: a 38-character notification cannot fit one line beside its tile at 360.
    // Text in another language than the page (lang="ko": an exam's lead-in, a story's line) is authored content, not a UI heading either.
    const pageLang = document.documentElement.lang || ''
    const content = block.closest('[lang]') !== null && block.closest('[lang]') !== document.documentElement && block.closest('[lang]').getAttribute('lang') !== pageLang
    const rowTitle = !/^h[1-6]$/.test(block.tagName.toLowerCase()) && (content || block.closest('[data-size="row"]') !== null || [...document.querySelectorAll('a')].some((link) => link.contains(block) && link.getBoundingClientRect().height > LINK_MAX))
    const heading = !rowTitle && (/^h[1-6]$/.test(block.tagName.toLowerCase()) || [...block.classList].some((name) => /^type-(title|heading|item)$/.test(name)))
    const text = lines.map((line) => line.words.map((word) => word.word).join(' ')).join(' ')
    const last = lines.at(-1).words.map((word) => word.word)
    const badBreak = lines.slice(1).some((line, index) => /^[%)\]”’»:;,.!?…·]/.test(line.words[0]?.word ?? '') || /[-(“‘«/]$/.test(lines[index].words.at(-1)?.word ?? ''))
    const freeName = block.closest('[data-free-name]') !== null
    wraps.push({ kind: badBreak ? 'bad-break' : 'lines', heading, freeName, text: text.slice(0, 90), chars: text.length, lines: lines.length, lastWords: last.length, last: last.join(' '), where: label(block), boxW: Math.round(box.width) })
  }
  const cuts = []
  for (const el of document.querySelectorAll('body *')) {
    const style = getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') continue
    const ellipsis = style.textOverflow === 'ellipsis'
    const clamp = style.webkitLineClamp && style.webkitLineClamp !== 'none'
    if (!ellipsis && !clamp) continue
    if (!el.textContent.trim() || el.closest('[aria-hidden=true], .sr-only')) continue
    // A clamp that is only taller than its lines (the text fits the width) is doing its job: the probe reported it before (24.2k).
    // Any overflow of an ellipsis or a clamp is a cut: the browser draws "…" from the first pixel (24.2k follow-up: "negotia…" was 141 in 140, defect
    // 2026-12-10-wrap-probe-tolerance-hid-one-pixel-cut). Only elements with ellipsis or clamp get here, so there is no tolerance.
    if (el.scrollWidth <= el.clientWidth) continue
    const onObject = el.closest('[data-object]') !== null
    // A chip drawn on an object (the level of a story book, the pair of a deck cover) is marked data-chip: a control of the object.
    // The value of a Select (data-slot select-value) is the field's content, as an input's value is: a name the user picked (a parent deck) cut with an
    // ellipsis is a name cut on purpose (a warning), the full name is in the list (24.2z, defect 2026-12-11-select-value-clipped-without-ellipsis).
    const fieldValue = el.closest('[data-slot="select-value"]') !== null
    const control = el.closest('[data-chip]') !== null || (smallControl(el) !== null && !onObject && !fieldValue)
    cuts.push({ kind: 'cut', text: el.textContent.trim().slice(0, 60), where: label(el), control, objectWord: onObject && !control, boxW: el.clientWidth, needW: el.scrollWidth })
  }
  const placeholders = []
  const pen = document.createElement('canvas').getContext('2d')
  for (const field of document.querySelectorAll('input[placeholder], textarea[placeholder]')) {
    const style = getComputedStyle(field)
    if (field.value !== '' || !field.placeholder.trim() || style.display === 'none' || style.visibility === 'hidden' || field.clientWidth === 0) continue
    if (field.closest('[aria-hidden=true]')) continue
    pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    const room = field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    // A textarea wraps its placeholder over lines; only its longest word must fit.
    const text = field.placeholder.trim()
    const pieces = field.tagName === 'TEXTAREA' ? text.split(/\s+/) : [text]
    const need = Math.max(...pieces.map((piece) => pen.measureText(piece).width))
    if (need > room + 0.5) placeholders.push({ kind: 'placeholder-cut', text: text.slice(0, 60), where: label(field), boxW: Math.round(room), needW: Math.ceil(need) })
  }
  return { wraps, cuts, placeholders }
}

/** The failures and warnings of what collectWrapReport found, each `{ kind, text, where }`. */
export function classifyWraps(report) {
  const failures = []
  const warnings = []
  for (const entry of report?.wraps ?? []) {
    if (entry.kind === 'split-word' || entry.kind === 'control-wraps' || entry.kind === 'bad-break') {
      failures.push(entry)
      continue
    }
    const orphan = entry.lastWords === 1 && entry.chars > 8
    if (entry.heading && orphan) failures.push({ ...entry, kind: 'heading-orphan' })
    else if (entry.heading && entry.chars <= SHORT_HEADING_CHARS && entry.freeName) warnings.push({ ...entry, kind: 'name-wraps' })
    else if (entry.heading && entry.chars <= SHORT_HEADING_CHARS) failures.push({ ...entry, kind: 'short-heading-wraps' })
    else if (orphan && entry.lines <= SHORT_BLOCK_LINES) failures.push({ ...entry, kind: 'orphan' })
    else if (orphan) warnings.push({ ...entry, kind: 'orphan' })
  }
  for (const entry of report?.cuts ?? []) {
    if (entry.control) failures.push({ ...entry, kind: 'control-cut' })
    // A word on an object (a deck cover's first word) up to 12 characters fits at every width; a longer one may end in "…" (24.2k).
    else if (entry.objectWord && [...entry.text].length <= OBJECT_WORD_MAX_CHARS) failures.push({ ...entry, kind: 'object-word-cut' })
    else warnings.push({ ...entry, kind: 'name-cut' })
  }
  // An empty field's placeholder that does not fit is cut text in a control (Reviewer 24.2l).
  for (const entry of report?.placeholders ?? []) failures.push(entry)
  return { failures, warnings }
}

const describe = (entry) =>
  `${entry.kind} "${entry.text}"${entry.last && entry.kind !== 'control-cut' ? ` (last line "${entry.last}")` : ''}${entry.kind === 'placeholder-cut' ? ` (${entry.needW} px in ${entry.boxW})` : ''} at ${entry.where}`

/** The row's line-break failures, worded for the report (empty for a row without the measure). */
export function wrapFailures(row) {
  const failures = row.wrapFailures ?? []
  return failures.length === 0 ? [] : [`${failures.length} broken line(s) or cut control text: ${failures.slice(0, 4).map(describe).join('; ')}`]
}

/** The row's line-break warnings, worded for the report. */
export function wrapWarnings(row) {
  const warnings = row.wrapWarnings ?? []
  return warnings.length === 0 ? [] : [`${warnings.length} orphan(s) in long text, name(s) cut on purpose or typed name(s) wrapped: ${warnings.slice(0, 3).map(describe).join('; ')}`]
}
