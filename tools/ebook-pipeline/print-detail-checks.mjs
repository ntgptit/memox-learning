// print-detail-checks.mjs — KGIU print details that no data field declares (speaker column, opening pictures, number tables,
// footnotes, note labels, Tips…), measured on the rendered chapter. `measurePrintDetails` runs inside the page:
// it must stay self-contained (page.evaluate serialises it).

export function measurePrintDetails(vw) {
  const errors = []
  let count = 0
  const wide = vw >= 640
  const rect = (n) => n.getBoundingClientRect()
  const css = (n, pseudo) => getComputedStyle(n, pseudo)
  const px = (v) => Number.parseFloat(v) || 0
  const all = (sel, root = document) => [...root.querySelectorAll(sel)].filter((n) => rect(n).width > 0)
  const idOf = (n) => n.closest('[data-block]')?.dataset.block ?? n.closest('[data-page-id]')?.dataset.pageId ?? '?'
  const fail = (n, msg) => errors.push(`${idOf(n)} ${msg}`)
  const check = (n, ok, msg) => {
    count += 1
    if (!ok) fail(n, typeof msg === 'function' ? msg() : msg)
  }
  const near = (a, b, tol = 1) => Math.abs(a - b) <= tol
  const textRects = (n) => {
    const r = document.createRange()
    r.selectNodeContents(n)
    return [...r.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5)
  }
  // Rects of one printed line can be split by inline marks; group them by vertical position.
  const lineLefts = (n) => {
    const lines = []
    for (const q of textRects(n).sort((a, b) => a.top + a.height / 2 - (b.top + b.height / 2))) {
      const mid = q.top + q.height / 2
      const last = lines.at(-1)
      if (last && Math.abs(last.mid - mid) < q.height * 0.6) last.left = Math.min(last.left, q.left)
      else lines.push({ mid, left: q.left })
    }
    return lines.map((l) => l.left)
  }
  const book = document.querySelector('[data-ebook-root]')?.dataset.book ?? ''
  if (!book.startsWith('korean-grammar-in-use/')) return { count, errors }
  const beginner = book.endsWith('/beginner')

  // Speaker column: wrapped speech and "= …" lines start under the speech
  for (const text of all('[data-kgiu-example] [data-line-text]')) {
    if (!/prose|warmup/.test(text.closest('[data-kgiu-example]').dataset.kgiuExample)) continue
    const line = text.closest('.eb-example-line')
    const who = line.querySelector('[data-example-speaker]')
    const left = rect(text).left
    const lefts = lineLefts(text)
    check(text, rect(who).right <= left + 1 && lefts.every((l) => near(l, left, 4)), () => `lời nói xuống dòng không thẳng cột chữ (${lefts.map((l) => Math.round(l - left))})`)
    const next = line.nextElementSibling
    if (next?.dataset.linePrefix === 'arrow') {
      const src = next.querySelector('[data-slot="source-text"]')
      const got = lineLefts(src)[0]
      check(src, near(got, left, 4), () => `dòng "=" lệch cột chữ của lời nói ${Math.round(got - left)}px`)
    }
  }

  // A/B pairs are separated by space only
  const pairSel = `[data-kgiu-example="prose"] [data-group-start]${beginner ? ', [data-block-kind="dialogue"] [data-group-start]' : ''}`
  for (const g of all(pairSel)) check(g, px(css(g).borderTopWidth) === 0, 'còn đường kẻ giữa hai cặp hội thoại')

  // Opening examples of Beginner
  if (beginner && wide) {
    for (const scene of all('[data-kgiu-example="warmup"] .eb-line-scene[data-line-scene]')) {
      // The declared picture column (K71) is measured by print-page-checks
      if (scene.closest('[data-media-width]')) continue
      const pic = scene.querySelector('[data-media-slot]')
      const text = scene.lastElementChild
      const small = scene.closest('[data-page-id]').dataset.pageId.endsWith('284')
      const picRect = rect(pic)
      const textRect = rect(text)
      check(pic, near(picRect.width, small ? 96 : 150), () => `tranh mở đầu rộng ${Math.round(picRect.width)}px`)
      const off = picRect.top + picRect.height / 2 - (textRect.top + textRect.height / 2)
      check(scene, near(off, 0, 1.5), () => `chữ mở đầu lệch giữa tranh ${off.toFixed(1)}px`)
      if (scene.previousElementSibling && scene.dataset.groupStart && !scene.closest('[data-frame-style]')) {
        const rule = css(scene, '::before')
        const left = rect(scene).left + px(rule.left)
        const right = rect(scene).right - px(rule.right)
        const block = rect(scene.closest('[data-block]'))
        check(scene, rule.content !== 'none' && px(rule.borderTopWidth) > 0 && near(left, textRect.left, 1.5) && near(right, block.right, 1.5), () => `đường chấm mở đầu từ ${Math.round(left - textRect.left)} tới ${Math.round(right - block.right)}px so với cột chữ`)
      }
    }
  }

  // Number tables
  for (const table of all('[data-kgiu-table="number-table"] table')) {
    const scale = Number.parseFloat(css(table).getPropertyValue('--eb-font-scale')) || 1
    check(table, near(px(css(table).fontSize), 16 * scale, 0.1), () => `bảng số cỡ ${css(table).fontSize}`)
    for (const cell of all('td, tr:not(.sr-only) th', table)) {
      if (!cell.textContent.trim()) continue
      const long = cell.querySelector('[data-number-cell="long"]')
      if (long) check(cell, near(px(css(long).fontSize), 14 * scale, 0.1), () => `ô số dài cỡ ${css(long).fontSize}`)
      const box = rect(cell)
      const rs = textRects(cell)
      const over = Math.max(...rs.map((r) => r.right)) - box.right
      const want = cell.textContent.trim().split('\n').length
      check(cell, over <= 0.5 && lineLefts(cell).length <= want, () => `ô số "${cell.textContent.trim().slice(0, 14)}" tràn ${over.toFixed(1)}px hoặc xuống ${lineLefts(cell).length}/${want} dòng`)
    }
  }

  // Heads without a group label take both head rows
  for (const head of all('.kgiu-table-shell thead')) {
    const rows = [...head.rows].filter((r) => !r.classList.contains('sr-only'))
    if (rows.length < 2) continue
    // A corner without a label is printed empty when it takes both head rows (SC 346)
    check(head, [...rows[0].cells].every((c) => c.textContent.trim() !== '' || c.rowSpan > 1), 'hàng nhóm cột còn ô trống')
  }

  // Double rule between repeated column pairs
  if (beginner) {
    for (const shell of all('[data-kgiu-repeat-heads="2"]')) {
      const cell = shell.querySelector('tbody tr')?.cells[1]
      check(shell, cell && css(cell).borderRightStyle === 'double', 'thiếu đường kẻ đôi giữa hai cặp cột')
    }
  }

  // Footnotes
  for (const note of all('[data-table-footnote]')) {
    const tr = note.querySelector('[data-footnote-translation]')
    if (!tr || note.children.length < 2) continue
    check(note, rect(tr).top >= rect(note.children[0]).bottom - 1 && !/^\s*[*★※]/.test(tr.textContent), 'chú thích bảng: bản dịch không xuống dòng riêng hoặc lặp dấu')
  }

  // Irregular tables: Korean base form on one line
  if (wide) {
    for (const cell of all('[data-kgiu-table="irregular-table"] tbody tr > :first-child')) {
      const ko = cell.querySelector(':is(span, p):not([lang])') ?? cell
      check(cell, lineLefts(ko).length === 1 && rect(ko).right <= rect(cell).right + 0.5, () => `cột đầu "${ko.textContent.trim().slice(0, 12)}" xuống dòng`)
    }
  }

  // "☞" lines hang on their sign
  for (const line of all('[data-cell-line-kind="pointer"]')) {
    const lefts = lineLefts(line.querySelector('p, span'))
    if (lefts.length < 2) continue
    const hang = lefts[1] - lefts[0]
    check(line, hang >= 12 && hang <= 28, () => `☞ thụt treo ${hang.toFixed(1)}px`)
  }

  // Tips never push into their lines
  for (const pair of all('[data-kgiu-with-tip]')) {
    const slot = rect(pair.querySelector('[data-tip-slot]'))
    const hostEl = pair.querySelector('[data-tip-host]')
    const host = rect(hostEl)
    const textRight = Math.max(...textRects(hostEl).map((r) => r.right))
    const beside = slot.top < host.bottom - 1
    check(pair, beside ? slot.left >= textRight - 1 : !wide || near(slot.right, rect(pair).right, 1.5), () => `Tip ${beside ? 'đè chữ' : 'không canh phải'}`)
  }
  if (wide) {
    for (const bank of all('[data-word-columns]').filter(() => book.endsWith('/advanced'))) {
      const xs = new Set(all('[data-word]', bank).map((w) => Math.round(rect(w).left / 4)))
      check(bank, xs.size === Number(bank.dataset.wordColumns), () => `hộp từ ${xs.size} cột, cần ${bank.dataset.wordColumns}`)
    }
  }

  // Pictures of a match card stay in the card
  for (const pic of all('.kgiu-match-node [data-media-slot]')) {
    const node = rect(pic.closest('.kgiu-match-node'))
    check(pic, rect(pic).right <= node.right + 0.5 && rect(pic).left >= node.left - 0.5, () => `tranh nối tràn khung ${Math.round(rect(pic).right - node.right)}px`)
  }

  // Chapter-test number: white disc in Intermediate, bare number in Advanced
  for (const disc of all('.kgiu-chapter-test-circle')) {
    const bare = css(disc).backgroundColor === 'rgba(0, 0, 0, 0)'
    check(disc, bare === book.endsWith('/advanced'), 'vòng trắng quanh số chương sai tập')
  }

  if (beginner) {
    for (const mark of all(':is([data-frame-kind="note"], [data-frame-kind="compare"]) .kgiu-note-marker')) {
      const round = px(css(mark).borderTopLeftRadius) >= 12 && css(mark).backgroundColor !== 'rgba(0, 0, 0, 0)'
      check(mark, round === (mark.dataset.markerKind === 'number'), () => `dấu "${mark.textContent}" ${round ? 'có' : 'không có'} nền tròn`)
    }
    for (const label of all('.kgiu-beg-more-pill')) {
      const frame = label.closest('.kgiu-frame')
      if (!frame || frame.querySelector('[data-block]') !== label.closest('[data-block]')) continue
      const top = rect(frame).top
      const pill = rect(label)
      const prev = frame.previousElementSibling
      check(label, pill.top < top && pill.bottom > top && (!prev || pill.top >= rect(prev).bottom - 1), () => `nhãn không vắt qua mép trên hộp (${Math.round(pill.top - top)}…${Math.round(pill.bottom - top)}px) hoặc đè khối trên`)
    }
    if (wide) {
      for (const box of all('[data-kgiu-under-note]')) {
        const text = rect(box.querySelector('[data-kgiu-example]')).left
        check(box, near(text - rect(box).left, 32), () => `ví dụ dưới đoạn thụt ${Math.round(text - rect(box).left)}px`)
      }
    }
    for (const table of all('[data-kgiu-table="picture-verbs"] table')) {
      const rows = [...table.tBodies[0].rows]
      const gap = rows.slice(1).some((r, i) => !near(rect(r).top, rect(rows[i]).bottom, 0.6))
      const doubled = rows.some((r) => [...r.cells].some((c) => px(css(c).borderTopWidth) + px(css(c).borderBottomWidth) > 0))
      check(table, !gap && !doubled, 'bảng tranh có khe hoặc viền đôi')
      if (wide) for (const pic of all('[data-media-slot]', table)) check(pic, near(rect(pic).width, 72), () => `tranh trong ô rộng ${Math.round(rect(pic).width)}px`)
    }
    for (const card of all('.kgiu-beg-opener-card')) {
      const lefts = textRects(card.querySelector('.kgiu-opener-title'))
      if (card.dataset.openerNumbered === 'false') {
        const box = rect(card)
        const mid = (Math.min(...lefts.map((r) => r.left)) + Math.max(...lefts.map((r) => r.right))) / 2
        check(card, near(mid, box.left + box.width / 2, 2), 'tên chương không ở giữa khung')
      }
      const cells = all('[data-kgiu-table="contents"] td:last-child', card.closest('[data-page-id]')).map((c) => c.querySelector('[lang]') ?? c)
      check(card, new Set(cells.map((c) => `${css(c).fontSize}/${css(c).fontWeight}/${css(c).color}`)).size <= 1 && cells.every((c) => css(c).fontWeight === '400'), 'mục lục mở chương không cùng cỡ, độ đậm, màu')
    }
    for (const label of all('[data-given-item] .kgiu-bogi-pill, [data-bogi-item] .kgiu-bogi-pill')) {
      const pic = label.closest('[data-given-item], [data-bogi-item]').querySelector('[data-media-slot]')
      if (wide && pic && rect(pic).left >= rect(label).right) check(label, near(rect(label).top, rect(pic).top, 8), () => `nhãn 보기 lệch đỉnh tranh ${Math.round(rect(label).top - rect(pic).top)}px`)
    }
  }
  return { count, errors }
}
