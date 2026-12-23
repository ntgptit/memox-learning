// print-page-checks.mjs — measuring rules of UI-12 section C on the KGIU books. `extractPrintPages` lists what the document
// declares (K70–K74: labels with a translation, picture columns, a picture beside the next block, news frames, ↓ arrows);
// `measurePrintPages` runs inside the page, measures that list and then the printed details no field declares
// (compare tables, signs, notes, sentence diagrams…). It must stay self-contained: page.evaluate serialises it.
export function extractPrintPages(doc) {
  const list = []
  for (const page of doc.pages ?? []) {
    ;(page.blocks ?? []).forEach((block, idx, blocks) => {
      const p = block.payload ?? {}
      const add = (rule, extra) => list.push({ id: block.blockId, rule, ...extra })
      const items = p.items ?? []
      if (block.appearance?.endsWith('flow-arrow')) add('flow-arrow')
      if (block.appearance === 'item-news') add('item-news', { count: items.filter((it) => it.kind !== 'context' && (it.prompt || it.sourceBox)).length })
      if (block.appearance === 'headlines') add('headlines', { words: p.wordBank?.length ?? 0 })
      if (block.kind === 'labeled-diagram' && p.labelTranslation) add('label-translation')
      if (block.kind === 'example-box' && p.mediaWidthPercent) add('picture-column', { width: p.mediaWidthPercent })
      if (block.kind === 'illustration' && p.besideNext) add('beside-next', { side: p.besideNext, width: p.widthPercent ?? 40, next: blocks[idx + 1]?.blockId })
      if (block.kind === 'exercise-fill' && block.appearance === 'picture-left' && items.length === 1 && items[0].segments) add('picture-flow', { width: blocks.find((b) => p.materialBlockIds?.includes(b.blockId))?.payload?.widthPercent ?? 40 })
      if (block.kind === 'cue-table' && block.appearance === 'sentence') add('sentence')
    })
  }
  return list
}

/** Runs in the page. */
export function measurePrintPages({ list, vw }) {
  const errors = []
  let count = list.length
  const book = document.querySelector('[data-ebook-root]')?.dataset.book ?? ''
  if (!book.startsWith('korean-grammar-in-use/')) return { count: 0, errors }
  const beginner = book.endsWith('/beginner')
  const wide = vw >= 640
  const rect = (n) => n.getBoundingClientRect()
  const css = (n, pseudo) => getComputedStyle(n, pseudo)
  const px = (v) => Number.parseFloat(v) || 0
  const near = (a, b, d = 2) => Math.abs(a - b) <= d
  const all = (sel, root = document) => [...root.querySelectorAll(sel)].filter((n) => rect(n).width > 0)
  const clear = (n) => css(n).backgroundColor === 'rgba(0, 0, 0, 0)'
  const rgb = (value) => {
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.fillStyle = value
    ctx.fillRect(0, 0, 1, 1)
    return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3)
  }
  const token = (n, name) => rgb(css(n).getPropertyValue(name).trim())
  const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 2)
  const lineRects = (n) => {
    const r = document.createRange()
    r.selectNodeContents(n)
    return [...r.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5)
  }
  const masthead = (frame, say) => {
    const bar = frame.querySelector('[data-news-masthead]')
    if (px(css(frame).borderTopWidth) < 1 || clear(frame)) say('khung báo không có viền hay nền')
    if (!bar || rect(bar).height < 8 || px(css(bar).borderBottomWidth) < 1 || clear(bar.firstElementChild)) say('khung báo không có dòng đầu khung')
    return bar
  }
  const RULES = {
    'flow-arrow'(root, x, say) {
      const after = css(root, '::after')
      if (!after.content.includes('↓')) return say('không có mũi tên ↓ sau khối')
      if (after.display !== 'block' || after.textAlign !== 'center' || px(after.fontSize) < 24) say(`mũi tên ${after.display}, ${after.textAlign}, cỡ ${after.fontSize}`)
      return undefined
    },
    'item-news'(root, x, say) {
      const frames = all('[data-kgiu-news="item"]', root)
      if (frames.length === 0 || (x.count > 0 && frames.length !== x.count)) say(`${frames.length} khung báo, dữ liệu có ${x.count} bài báo`)
      for (const frame of frames) {
        const bar = masthead(frame, say)
        const text = frame.querySelector('.kgiu-item-source-box')
        if (!text || (bar && rect(text).top < rect(bar).bottom - 1)) say('bài báo không nằm dưới dòng đầu khung')
        if (text && px(css(text).borderTopWidth) > 0) say('bài báo còn khung riêng bên trong khung báo')
        if (frame.querySelector('input, textarea')) say('câu cần điền nằm trong khung báo')
      }
    },
    headlines(root, x, say) {
      const frame = root.querySelector('[data-kgiu-news="headlines"]')
      if (!frame) return say('không có khung báo quanh các tít')
      const bar = masthead(frame, say)
      const words = all('[data-word]', frame)
      if (words.length !== x.words) say(`${words.length} tít, dữ liệu có ${x.words}`)
      const columns = new Set(words.map((w) => Math.round(rect(w).left))).size
      if (columns !== (wide ? 2 : 1)) say(`tít xếp ${columns} cột ở ${vw}px`)
      if (words.some((w) => px(css(w).borderTopWidth) < 1)) say('tít không có khung')
      if (bar && words.some((w) => rect(w).top < rect(bar).bottom)) say('tít đè lên dòng đầu khung')
      return undefined
    },
    'label-translation'(root, x, say) {
      if (!wide) return undefined
      const pins = all('.eb-diagram-pin', root)
      const own = pins.filter((n) => n.querySelector('[data-pin-translation]'))
      // An English label repeats itself in the English translation, so nothing stands under it there
      if (own.length === 0 && pins.every((n) => !/\p{Script=Hangul}/u.test(n.textContent)) && !x.translated) return undefined
      if (own.length === 0) return say('không nhãn nào có dòng dịch')
      const frame = rect(root.querySelector('.kgiu-diagram-frame'))
      for (const pin of own) {
        const small = pin.querySelector('[data-pin-translation]')
        const label = [...pin.children].find((n) => n !== small && rect(n).height > 0)
        if (rect(small).height === 0 || rect(small).top < rect(label).bottom - 2) say(`dịch của "${label.textContent}" không nằm dưới nhãn`)
        if (px(css(small).fontSize) >= px(css(label).fontSize)) say(`dịch của "${label.textContent}" không nhỏ hơn nhãn`)
        if (rect(small).bottom > frame.bottom || rect(small).left < frame.left || rect(small).right > frame.right) say(`dịch của "${label.textContent}" ra ngoài tranh`)
      }
      pins.forEach((a, i) => {
        for (const b of pins.slice(i + 1)) {
          const [p, q] = [rect(a), rect(b)]
          if (p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) say(`nhãn "${a.textContent}" đè "${b.textContent}"`)
        }
      })
      return undefined
    },
    'picture-column'(root, x, say) {
      const scenes = all('.eb-line-scene[data-line-scene]', root)
      if (scenes.length === 0) say('không có tranh nào trong hộp câu mẫu')
      if (!wide) return
      for (const scene of scenes) {
        const share = (rect(scene.querySelector('[data-media-slot]')).width / rect(scene).width) * 100
        if (Math.abs(share - x.width) > 3) say(`cột tranh ${Math.round(share)}%, cần ${x.width}%`)
      }
    },
    'beside-next'(root, x, say) {
      const pic = rect(root)
      const next = document.querySelector(`[data-block="${x.next}"]`)
      if (!next) return say(`không thấy khối ${x.next} đứng cạnh`)
      const other = rect(next)
      if (!wide) return pic.bottom > other.top + 1 ? say('tranh không nằm trên khối kế tiếp ở điện thoại') : undefined
      if (pic.top > other.bottom || pic.bottom < other.top) say('tranh không nằm cạnh khối kế tiếp')
      if (x.side === 'left' ? pic.right > other.left + 1 : pic.left < other.right - 1) say(`tranh không nằm bên ${x.side}`)
      const share = (pic.width / rect(root.closest('[data-kgiu-page-group]') ?? root.parentElement).width) * 100
      if (Math.abs(share - x.width) > 3) say(`tranh ${Math.round(share)}%, cần ${x.width}%`)
      return undefined
    },
    'picture-flow'(root, x, say) {
      if (!wide) return
      const pic = root.querySelector('[data-picture-flow] [data-material]')
      if (!pic) return say('tranh không nằm trong đoạn văn')
      const box = rect(pic.closest('[data-picture-flow]'))
      const lines = all('[data-picture-flow] .eb-f-text', root).flatMap(lineRects)
      const p = rect(pic)
      const share = (p.width / box.width) * 100
      if (Math.abs(share - x.width) > 3) say(`tranh ${Math.round(share)}%, cần ${x.width}%`)
      if (!lines.some((l) => l.top < p.bottom && l.left > p.right)) say('không có dòng nào chạy bên cạnh tranh')
      if (lines.some((l) => l.top < p.bottom - 2 && l.bottom > p.top + 2 && l.left < p.right - 1)) say('chữ đè lên tranh')
      if (!lines.some((l) => l.top >= p.bottom && near(l.left, box.left, 12))) say('các dòng dưới tranh không về mép trái')
      return undefined
    },
    sentence(root, x, say) {
      const group = root.closest('[data-kgiu-page-group="sentences"]')
      const cells = group ? [...group.children] : []
      if (cells.length < 2 || !wide) return
      if (!cells.some((c, i) => i > 0 && rect(c).left > rect(cells[i - 1]).right - 1)) say('các sơ đồ câu không đứng cạnh nhau')
      const scroll = root.querySelector('.eb-cue-table-scroll')
      if (scroll.scrollWidth > scroll.clientWidth + 1) say(`sơ đồ câu tràn ${scroll.scrollWidth - scroll.clientWidth}px`)
    },
  }
  for (const x of list) {
    const root = document.querySelector(`[data-block="${x.id}"]`)
    if (!root) { errors.push(`${x.id} ${x.rule}: không thấy khối`); continue }
    RULES[x.rule](root, x, (msg) => errors.push(`${x.id} ${x.rule}: ${msg}`))
  }

  const check = (n, ok, msg) => {
    count += 1
    if (!ok) errors.push(`${n.closest('[data-block]')?.dataset.block ?? '?'} ${typeof msg === 'function' ? msg() : msg}`)
  }

  // ○ and × stand in the middle of their cell, × drawn larger because its glyph is smaller; the arrow is a shape
  for (const sign of all('[data-cell-sign]')) {
    if (sign.dataset.cellSign === 'arrow') {
      if (!beginner) check(sign, rect(sign).width >= 24 && css(sign).clipPath !== 'none' && !clear(sign), () => `mũi tên giữa hai bảng ${Math.round(rect(sign).width)}px`)
      continue
    }
    // ::first-line only styles a block, so read it on the span the kit makes a flex item, or on the sign itself
    const span = sign.querySelector('[data-cue-cell-stack] span:not([lang])')
    const size = px(css(span ?? sign, '::first-line').fontSize) / px(css(sign).fontSize)
    const first = lineRects(sign)[0]
    const cell = rect(sign.closest('td, th') ?? sign.parentElement)
    const want = sign.dataset.cellSign === 'cross' ? 1.5 : 1.125
    check(sign, near(size, want, 0.05) && near((first.left + first.right) / 2, (cell.left + cell.right) / 2, 3), () => `dấu ${sign.dataset.cellSign} cỡ ${size.toFixed(2)}em, lệch giữa ô ${Math.round((first.left + first.right - cell.left - cell.right) / 2)}px`)
  }
  for (const phrase of all('[data-cell-phrase]').filter((n) => !n.closest('[data-compare-criterion]'))) check(phrase, css(phrase).textAlign === 'center', 'ô một cụm từ không canh giữa')

  // Bold words of a table are ink on no ground
  for (const mark of all('[data-block-kind="cue-table"] .eb-ev-mark:not([data-evidence="a"], [data-evidence="b"], [data-evidence="c"])')) {
    check(mark, clear(mark) && px(css(mark).fontWeight) >= 700, 'chữ ==đậm== trong bảng còn nền hay không đậm')
  }

  // ☞ before a remark: its own colour, the text hangs behind it
  for (const p of all('[data-cell-line-kind="pointer"] p:not([lang])')) {
    check(p, css(p, '::first-letter').color !== css(p).color && px(css(p).textIndent) < 0, '☞ không có màu riêng hay chữ không treo sau dấu')
  }

  // The dash of a grammar form stays with the syllable after it
  for (const head of all('[data-form-head]')) {
    const mids = lineRects(head).map((r) => (r.top + r.bottom) / 2)
    check(head, Math.max(...mids) - Math.min(...mids) < px(css(head).fontSize), () => `"${head.textContent}" bị ngắt sau dấu gạch`)
  }

  // Cells of a rule table with several lines read from the left
  for (const cell of all('[data-kgiu-table="rule"] tbody td')) {
    if (cell.querySelector('[data-cue-cell-stack] [data-cue-cell-stack]')) check(cell, ['left', 'start'].includes(css(cell).textAlign), 'ô nhiều dòng không canh trái')
  }

  // The remark sign of a note: a drawn bulb
  for (const mark of all('[data-marker-kind="bulb"]')) {
    const bulb = mark.querySelector('svg')
    check(mark, bulb && rect(bulb).width >= 16 && css(bulb).color !== css(mark.nextElementSibling).color, 'dấu ✎ không vẽ thành bóng đèn có màu')
  }

  // A lone last formula takes both columns
  if (wide) {
    for (const last of all('[data-block-kind="example-box"][data-columns="2"] [data-kgiu-example="formula"] [data-example-cluster="true"] .eb-example-line:last-child:nth-child(odd)')) {
      check(last, near(rect(last).width, rect(last.parentElement).width, 3), 'dòng lẻ cuối không hết bề ngang')
    }
  }
  if (beginner) return { count, errors: [...new Set(errors)] }

  // Intermediate and Advanced
  for (const box of all('.kgiu-passage-box')) check(box, same(rgb(css(box).backgroundColor), token(box, '--eb-paper')), () => `hộp đoạn văn nền ${css(box).backgroundColor}`)
  for (const head of all('[data-kgiu-table="compare-table"] tbody th')) {
    check(head, same(rgb(css(head).backgroundColor), token(head, '--kgiu-tbl-compare-head')) && css(head).verticalAlign === 'middle' && css(head).textAlign === 'center', () => `cột đầu bảng so sánh ${css(head).backgroundColor}, ${css(head).verticalAlign}`)
  }
  for (const cell of all('[data-kgiu-table="default"] tbody th[colspan]:not([colspan="1"], :first-child)')) {
    check(cell, same(rgb(css(cell).backgroundColor), token(cell, '--eb-paper')), () => `ô gộp giữa hàng nền ${css(cell).backgroundColor}`)
  }
  for (const note of all('[data-table-footnote][data-footnote-sign]')) {
    const scale = Number.parseFloat(css(note).getPropertyValue('--eb-font-scale')) || 1
    check(note, near(px(css(note).fontSize), 16 * scale, 0.1), () => `chú thích có dấu cỡ ${css(note).fontSize}`)
  }
  for (const bar of all('.kgiu-compare-head-cell :is(.kgiu-int-column-bar, .kgiu-adv-column-bar)')) {
    check(bar, same(rgb(css(bar).backgroundColor), token(bar, '--kgiu-tbl-compare-head')), () => `đầu cột so sánh nền ${css(bar).backgroundColor}`)
  }
  if (book.endsWith('/advanced')) {
    for (const table of all('.kgiu-frame-note [data-kgiu-table="default"]')) {
      const head = table.querySelector('thead tr:not(.sr-only) th')
      if (head) check(table, same(rgb(css(head).backgroundColor), token(table, '--kgiu-tbl-compare-head')), () => `đầu bảng trong khung vàng nền ${css(head).backgroundColor}`)
      if (table.dataset.kgiuRepeatHeads === '2') {
        const pair = table.querySelector('tbody tr > :nth-child(2)')
        check(table, css(pair).borderRightStyle === 'double', 'không có gạch đôi giữa hai nửa bảng')
      }
    }
  } else if (vw >= 1024) {
    for (const pic of all('[data-kgiu-table="default"] tbody td:first-child :is(img, [role="img"])')) check(pic, rect(pic).width >= 179, () => `tranh cột đầu ${Math.round(rect(pic).width)}px, cần 180px`)
  }
  if (wide) {
    // A picture beside a talk fills its column, 36% of the row (the column shrinks with the picture, so measure the row)
    for (const pic of all('.kgiu-pic-left-media .kgiu-illustration-img')) {
      const column = rect(pic.closest('.kgiu-pic-left-layout')).width * 0.36
      check(pic, rect(pic).height > 380 || rect(pic).width >= column * 0.7, () => `tranh cạnh lời thoại rộng ${Math.round((rect(pic).width / column) * 100)}% cột tranh`)
    }
    // The translation of an example "beside" its sentence starts one letter after it, or on the next line when it does not fit
    for (const line of all('[data-block-kind="example-box"][data-translation-placement="beside"] [data-kgiu-example] .eb-example-line')) {
      const parts = [...line.children].filter((n) => rect(n).width > 0)
      const [a, b] = [parts.at(-2), parts.at(-1)]
      if (!a || !b?.matches('[lang], :has([lang])')) continue
      const gap = rect(b).left - rect(a).right
      const next = rect(b).top >= rect(a).bottom - 4
      check(line, next || (gap >= 8 && gap <= 28), () => `câu dịch cách câu ${Math.round(gap)}px`)
    }
  }
  return { count, errors: [...new Set(errors)] }
}
