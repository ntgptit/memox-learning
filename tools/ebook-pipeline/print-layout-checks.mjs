// print-layout-checks.mjs — one measuring rule per printed-layout field of the KGIU books, K57–K69:
// cell speakers, picture bubbles, match column heads, fill groups, rest blanks, pictures above sentences, comic strip,
// time line, passage columns, plain diagram labels, appendix headings, dotted frame. Every rule starts from the document,
// so a field that is declared but not drawn is an error.
const HEADINGS = new Set(['topic', 'word-box', 'tab'])

const segmentsOf = (item) => [...(item?.segments ?? []), ...(item?.lines ?? []).flatMap((l) => l?.segments ?? [])]

export function extractPrintLayout(doc) {
  const list = []
  for (const page of doc.pages ?? []) {
    ;(page.blocks ?? []).forEach((block, idx) => {
      const p = block.payload ?? {}
      const add = (rule, extra) => list.push({ id: block.blockId, rule, ...extra })
      const groups = p.groups ?? []
      const items = p.items ?? groups.flatMap((g) => g.items ?? [])
      const bubbles = [...(block.kind === 'dialogue' ? p.lines ?? [] : items.flatMap((it) => it?.lines ?? []))].filter((l) => l?.bubble)
      if (bubbles.length > 0) add('bubble', { lines: bubbles.map((l) => ({ lineId: l.lineId, bubble: l.bubble })), dialogue: block.kind === 'dialogue' })
      if (block.kind === 'cue-table') {
        const speakers = (p.rows ?? []).flatMap((r) => r.cells ?? []).flatMap((c) => (typeof c === 'string' ? [] : c.lines ?? [])).filter((l) => l.speaker).length
        if (speakers > 0) add('cell-speaker', { speakers })
      }
      if (block.kind === 'exercise-match' && p.columnHeads) add('column-heads', { heads: p.columnHeads })
      for (const g of groups) {
        if (g.numberHidden || g.mediaPlacement || g.mediaWidthPercent) add('group', { groupId: g.groupId, numberHidden: g.numberHidden === true, width: g.mediaWidthPercent ?? null, hasPicture: Boolean(g.assetId), beside: (g.mediaPlacement ?? (block.appearance === 'picture-left' ? 'left' : null)) === 'left' })
      }
      if (block.kind === 'exercise-fill') {
        const rest = items.flatMap(segmentsOf).filter((s) => s.kind === 'blank' && s.size === 'rest' && s.given !== true).length
        if (rest > 0) add('rest-blank', { rest })
        if (p.mediaPlacement === 'above') add('media-above', { pictures: items.filter((it) => it.assetId).length })
      }
      if (block.kind === 'illustration-gallery' && (block.appearance === 'comic-5' || block.appearance === 'timeline')) add(block.appearance, { count: p.items.length })
      if (block.kind === 'reading-passage' && p.columns) add('passage-columns', { columns: p.columns, count: p.paragraphs.length })
      if (block.kind === 'labeled-diagram' && p.labelStyle === 'plain') add('plain-label', { count: p.hotspots.length })
      if (block.kind === 'section-heading' && HEADINGS.has(block.appearance)) add('heading', { look: block.appearance, badge: Boolean(p.badge), marked: /\*\*/.test(p.title), first: idx === 0 })
      if (p.frameStyle) add('frame-style', { style: p.frameStyle })
    })
  }
  return list
}

/** Runs in the page. */
export function measurePrintLayout({ list, vw }) {
  const errors = []
  const wide = vw >= 640
  const rect = (n) => n.getBoundingClientRect()
  const css = (n) => getComputedStyle(n)
  const near = (a, b, d = 2) => Math.abs(a - b) <= d
  const after = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
  const tops = (nodes) => new Set(nodes.map((n) => Math.round(rect(n).top / 4))).size
  const lefts = (nodes) => {
    const out = []
    for (const n of nodes) if (!out.some((l) => near(l, rect(n).left, 3))) out.push(rect(n).left)
    return out.length
  }
  const clear = (n) => css(n).backgroundColor === 'rgba(0, 0, 0, 0)'
  const RULES = {
    'cell-speaker'(root, x, say) {
      const marks = [...root.querySelectorAll('[data-cell-line-speaker]')].filter((n) => rect(n).width > 0)
      if (marks.length !== x.speakers) say(`${marks.length} nhãn người nói, dữ liệu có ${x.speakers}`)
      for (const cell of root.querySelectorAll('[data-cell-speakers]')) {
        const own = [...cell.querySelectorAll('[data-cell-line-speaker]')].filter((n) => rect(n).width > 0)
        const texts = own.map((n) => n.nextElementSibling)
        if (lefts(own) > 1 || lefts(texts) > 1) say(`trong một ô có ${lefts(own)} cột nhãn, ${lefts(texts)} cột chữ`)
        if (own.some((n, i) => rect(texts[i]).left < rect(n).right)) say('chữ đè lên nhãn')
      }
    },
    bubble(root, x, say) {
      for (const line of x.lines) {
        const b = root.querySelector(`[data-bubble-line="${line.lineId}"]`)
        if (!b || rect(b).height === 0) { say(`${line.lineId}: không có bong bóng`); continue }
        if (b.dataset.bubble !== line.bubble) say(`${line.lineId}: vẽ ${b.dataset.bubble}, cần ${line.bubble}`)
        if (parseFloat(css(b).borderTopWidth) < 1 || clear(b)) say(`${line.lineId}: bong bóng không có khung hay nền`)
        const [r, g, bl] = css(b).backgroundColor.match(/\d+/g).map(Number)
        const yellow = Math.min(r, g) - bl > 25
        if (yellow !== (line.bubble === 'thought')) say(`${line.lineId}: màu nền ${css(b).backgroundColor} không đúng kiểu ${line.bubble}`)
        const scene = b.closest('[data-bubble-scene]')
        const picture = scene?.querySelector('[data-media-slot]') ?? (x.dialogue ? root.previousElementSibling?.querySelector('[data-media-slot], img') ?? root.querySelector('[data-line-scene] [data-media-slot]') : null)
        if (!picture) { say(`${line.lineId}: bong bóng không đi với tranh nào`); continue }
        if (!after(picture, b)) say(`${line.lineId}: bong bóng đọc trước tranh`)
        const p = rect(picture)
        const r2 = rect(b)
        if (r2.top < p.bottom - 1 && r2.left < p.right - 1 && r2.right > p.left + 1) say(`${line.lineId}: bong bóng đè lên tranh`)
        if (b.scrollWidth > b.clientWidth + 1) say(`${line.lineId}: chữ tràn bong bóng`)
      }
      for (const scene of root.querySelectorAll('[data-bubble-scene]')) {
        const item = scene.closest('.eb-f-item, .kgiu-choice-item')
        const sentence = item && [...item.querySelectorAll('.eb-f-text, textarea, input')].find((n) => !scene.contains(n))
        if (sentence && !after(scene, sentence)) say('câu đọc trước bong bóng')
      }
    },
    'column-heads'(root, x, say) {
      const heads = [...root.querySelectorAll('[data-match-head]')].filter((n) => rect(n).height > 0)
      if (heads.length !== 2) return say(`${heads.length} đầu cột, cần 2`)
      const sides = [root.querySelector('[data-match-left]'), root.querySelector('[data-match-right]')]
      heads.forEach((h, i) => {
        const column = rect(sides[i].parentElement)
        if (rect(h).bottom > column.top + 1 || !near((rect(h).left + rect(h).right) / 2, (column.left + column.right) / 2, 3)) say(`đầu cột ${i + 1} không nằm giữa phía trên cột của nó`)
        if (sides[i].parentElement.getAttribute('aria-label') !== h.textContent.trim()) say(`cột ${i + 1} không mang tên "${h.textContent.trim()}" cho trình đọc màn hình`)
      })
    },
    group(root, x, say) {
      const group = root.querySelector(`[data-item-group="${x.groupId}"]`)
      if (!group) return say(`không thấy nhóm ${x.groupId}`)
      const number = group.querySelector('[data-item-group-number]')
      if (x.numberHidden && number) say(`${x.groupId}: vẫn hiện số nhóm`)
      if (x.numberHidden && !group.getAttribute('aria-label')) say(`${x.groupId}: nhóm không có tên`)
      const picture = group.querySelector('[data-group-stimulus] img, [data-group-stimulus] [role="img"]')
      if (!x.hasPicture) return undefined
      if (!picture) return say(`${x.groupId}: không có tranh`)
      const first = [...group.querySelectorAll('.eb-f-item, [data-fill-context]')].find((n) => rect(n).height > 0)
      const p = rect(picture)
      const beside = wide && x.beside
      if (first && (beside ? p.right > rect(first).left + 1 : p.bottom > rect(first).top + 1)) say(`${x.groupId}: tranh không nằm ${beside ? 'bên trái' : 'phía trên'} câu`)
      const share = (p.width / rect(group).width) * 100
      if (wide && x.width && Math.abs(share - x.width) > 4) say(`${x.groupId}: tranh ${Math.round(share)}%, cần ${x.width}%`)
      return undefined
    },
    'rest-blank'(root, x, say) {
      const blanks = [...root.querySelectorAll('[data-blank-size="rest"]')].filter((n) => rect(n).width > 0)
      if (blanks.length !== x.rest) say(`${blanks.length} ô "rest", dữ liệu có ${x.rest}`)
      for (const b of blanks) {
        const line = b.closest('.eb-f-text')
        const em = parseFloat(css(b).fontSize)
        const box = rect(line)
        const min = Math.min(8 * em, box.width - 3 * em)
        if (rect(b).width < min - 1) say(`ô "rest" rộng ${Math.round(rect(b).width)}px, tối thiểu ${Math.round(min)}px`)
        if (box.right - rect(b).right > 2.5 * em) say(`ô "rest" dừng cách mép dòng ${Math.round(box.right - rect(b).right)}px`)
        const words = [...line.querySelectorAll('[data-flow-word]')].filter((w) => after(b, w))
        if (words[0] && /^[.,?!…]+\s*$/.test(words[0].textContent) && rect(words[0]).top > rect(b).bottom) say('dấu câu sau ô "rest" rớt dòng')
      }
    },
    'media-above'(root, x, say) {
      const cells = [...root.querySelectorAll('[data-media-above]')]
      if (cells.length !== x.pictures) say(`${cells.length} ô có tranh ở trên, dữ liệu có ${x.pictures}`)
      for (const cell of cells) {
        const pic = rect(cell.querySelector('[data-media-slot]'))
        const text = rect([...cell.querySelectorAll('.eb-f-text')].find((n) => !n.closest('[data-bubble]')))
        if (text.top < pic.bottom - 1) say('câu không nằm dưới tranh')
        if (pic.width < Math.min(cell.clientWidth, 352) * 0.95) say(`tranh ${Math.round(pic.width)}px trong ô ${cell.clientWidth}px`)
      }
    },
    'comic-5'(root, x, say) {
      const frames = [...root.querySelectorAll('[data-comic-frame]')]
      if (frames.length !== x.count) say(`${frames.length} khung, cần ${x.count}`)
      if (lefts(frames) !== Math.min(x.count, wide ? 5 : 2)) say(`${lefts(frames)} cột ở ${vw}px`)
      if (frames[1] && rect(frames[1]).left - rect(frames[0]).right > 1) say('các khung không liền nhau')
      if (frames.length && parseFloat(css(frames[0].parentElement).borderTopWidth) < 1) say('dải tranh không có viền ngoài')
      for (const f of frames) {
        const n = f.querySelector('[data-comic-number]')
        if (n && rect(n).bottom > rect(f.querySelector('[data-strip-picture]')).top + 1) say('số khung không nằm trên tranh')
      }
    },
    timeline(root, x, say) {
      const items = [...root.querySelectorAll('[data-timeline-item]')]
      if (items.length !== x.count) say(`${items.length} mốc, cần ${x.count}`)
      const texts = items.map((i) => i.querySelector('[data-timeline-text]'))
      const pictures = items.map((i) => rect(i.querySelector('[data-timeline-picture]')))
      if (!wide) {
        if (lefts(items) !== 1 || items.some((n, i) => i > 0 && rect(n).top < rect(items[i - 1]).bottom - 1)) say('không thành danh sách dọc')
        if (parseFloat(css(root.querySelector('[data-appearance="timeline"]')).borderLeftWidth) < 1) say('không có vạch trái')
        return
      }
      if (tops(texts) !== 1 || texts.some((t, i) => i > 0 && rect(t).left < rect(texts[i - 1]).left)) say('các mốc không nằm trên một trục theo thời gian')
      if (texts.some((t) => parseFloat(css(t).borderTopWidth) < 1)) say('không có trục ngang')
      pictures.forEach((p, i) => {
        const t = rect(texts[i])
        if (i % 2 === 0 ? p.bottom > t.top + 1 : p.top < t.bottom - 1) say(`tranh ${i + 1} không xen kẽ trên dưới`)
        if (i >= 2 && p.left < pictures[i - 2].right - 1) say(`tranh ${i + 1} đè tranh ${i - 1}`)
      })
    },
    'passage-columns'(root, x, say) {
      const paras = [...root.querySelectorAll('[data-paragraph]')]
      const want = wide ? Math.min(x.columns, x.count) : 1
      if (lefts(paras) !== want) say(`${lefts(paras)} cột ở ${vw}px, cần ${want}`)
      if (want > 1 && !near(rect(paras[0]).top, rect(paras[1]).top)) say('không đọc theo hàng')
    },
    'plain-label'(root, x, say) {
      const pins = [...root.querySelectorAll('.eb-diagram-pin')]
      if (pins.length !== x.count) say(`${pins.length} nhãn, cần ${x.count}`)
      if (!wide) return
      const frame = rect(root.querySelector('.kgiu-diagram-frame'))
      for (const pin of pins) {
        if (!clear(pin) || parseFloat(css(pin).borderTopWidth) > 0 || css(pin).boxShadow !== 'none') say(`nhãn "${pin.textContent}" còn nền hay viền`)
        const r = rect(pin)
        if (pin.dataset.pinLine === 'one' && [...pin.querySelectorAll('span')].some((n) => rect(n).height > parseFloat(css(n).fontSize) * 2)) say(`nhãn "${pin.textContent}" xuống dòng`)
        if (r.left < frame.left || r.right > frame.right || r.top < frame.top || r.bottom > frame.bottom) say(`nhãn "${pin.textContent}" ra ngoài tranh`)
        if (r.width > frame.width * (pin.dataset.pinLine === 'one' ? 0.45 : 0.22)) say(`nhãn "${pin.textContent}" rộng ${Math.round((r.width / frame.width) * 100)}% tranh`)
        if (parseFloat(css(pin).fontSize) < 13) say(`nhãn "${pin.textContent}" cỡ ${css(pin).fontSize}`)
      }
    },
    heading(root, x, say) {
      const node = root.querySelector(`[data-kgiu-heading="${x.look}"]`)
      if (!node) return say(`không vẽ kiểu "${x.look}"`)
      const title = node.querySelector('h2, h3, h4')
      if (x.look === 'topic') {
        if (root.querySelector('[data-kgiu-lesson-band]')) say('vẫn là dải tiêu đề')
        const num = title.querySelector('span')
        if (x.badge && css(num).color === css(title).color) say('số không khác màu chữ')
      }
      if (x.look === 'word-box') {
        const box = node.querySelector('.kgiu-beg-word-box')
        if (!box.contains(title) || parseFloat(css(box).borderTopWidth) < 2 || clear(box)) say('không có khung viền dày')
        const badge = node.querySelector('span')
        if (x.badge && (rect(badge).right > rect(box).left || !near(rect(badge).top, rect(box).top, 6))) say('huy hiệu không nằm ngoài mép trái, ngang mép trên')
        const word = title.querySelector('strong')
        if (x.marked && (!word || css(word).color === css(title).color || css(word).fontFamily === css(title).fontFamily)) say('chữ Hàn không phải chữ đỏ có chân')
      }
      if (x.look === 'tab') {
        const card = title.parentElement
        const [r, g, b] = css(card).backgroundColor.match(/\d+/g).map(Number)
        if (css(title).color !== 'rgb(255, 255, 255)' || r + g + b > 420) say('không phải thẻ nâu chữ trắng')
        const page = root.closest('[data-page-id]')
        if (x.first && rect(node).top - rect(page).top > 4) say(`thẻ cách mép trên trang ${Math.round(rect(node).top - rect(page).top)}px`)
        if (rect(card).left - rect(node).left < 8) say('không thấy dải vàng hai bên thẻ')
      }
      return undefined
    },
    'frame-style'(root, x, say) {
      const frame = root.querySelector(`[data-frame-style="${x.style}"]`)
      if (!frame || css(frame).borderTopStyle !== x.style || parseFloat(css(frame).borderTopWidth) < 1) return say(`không có khung ${x.style}`)
      for (const pic of root.querySelectorAll('img, [role="img"]')) if (!frame.contains(pic)) say('tranh nằm ngoài khung')
      for (const row of frame.querySelectorAll('[data-group-start]')) {
        if (parseFloat(css(row).borderTopWidth) > 0 || !['none', 'normal'].includes(getComputedStyle(row, '::before').content)) say('còn đường kẻ giữa các hàng')
      }
      return undefined
    },
  }
  for (const x of list) {
    const root = document.querySelector(`[data-block="${x.id}"]`)
    if (!root) { errors.push(`${x.id} ${x.rule}: không thấy khối`); continue }
    RULES[x.rule](root, x, (msg) => errors.push(`${x.id} ${x.rule}: ${msg}`))
  }
  return { count: list.length, errors: [...new Set(errors)] }
}
