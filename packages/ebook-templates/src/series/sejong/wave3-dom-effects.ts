export function applySejongPageDomEffects(el: HTMLElement): () => void {
  for (const btn of el.querySelectorAll<HTMLButtonElement>('[data-fill-choice] .eb-choice-btn')) {
    const len = (btn.textContent ?? '').replace(/\s+/g, '').length
    if (len > 0) btn.dataset.sjSyllables = String(Math.min(len, 4))
  }
  for (const footer of el.querySelectorAll<HTMLElement>('[data-exercise-footer]')) {
    footer.dataset.sjCheck = ''
  }
  for (const td of el.querySelectorAll<HTMLTableCellElement>('[data-block-kind="exercise-table"][data-appearance="sj-drill-table"] tbody tr:first-child td:first-child')) {
    const raw = (td.textContent ?? '').trim()
    if (raw.startsWith('보기 ')) {
      td.dataset.sjBogi = 'true'
      td.dataset.sjBogiRest = raw.slice(3).trim()
    }
  }
  for (const linesEl of el.querySelectorAll<HTMLElement>('[data-fill-lines]')) {
    if (!linesEl.querySelector('[data-speaker-colon]')) continue
    for (const child of Array.from(linesEl.children)) {
      if (child instanceof HTMLElement && !child.querySelector('[data-speaker-colon]')) {
        child.dataset.sjNoSpeaker = 'true'
      }
    }
  }
  for (const container of el.querySelectorAll<HTMLElement>('.sj-frame-sj-reading-panel [data-block-kind="reading-passage"], .sj-example-sj-model .sj-example-body, [data-sj-grid-letter="true"] .sj-gl-lines')) {
    const paras = Array.from(container.querySelectorAll<HTMLElement>('p:not([lang]):not(.sj-gloss), .eb-example-line-source, .eb-f-text'))
    const hasLetterGreet = paras.length >= 3 && /에게\s*$/.test((paras[0]?.textContent ?? '').trim())
    const lastText = (paras.at(-1)?.textContent ?? '').trim()
    const hasSignOff = lastText.startsWith('- ') || (hasLetterGreet && lastText.length <= 10 && !/[.?!]$/.test(lastText))
    if (hasLetterGreet || hasSignOff) {
      container.dataset.sjLetter = 'true'
      if (hasLetterGreet && paras[0]) paras[0].dataset.sjGreeting = 'true'
      if (hasSignOff && paras.at(-1)) paras.at(-1)!.dataset.sjSignature = 'true'
    }
    for (const p of paras) {
      if ((p.textContent ?? '').trim().startsWith('- ')) p.dataset.sjSignature = 'true'
    }
  }
  for (const scene of el.querySelectorAll<HTMLElement>('.sj-example-sj-listening-scene, .sj-example-sj-listening-scene-round')) {
    const callouts = Array.from(scene.querySelectorAll<HTMLElement>('[data-line-role="callout"]'))
    callouts.forEach((callout, idx) => {
      callout.dataset.sjBubble = String(idx + 1)
      callout.dataset.sjTail = idx === 1 ? 'right' : 'left'
      const sp = callout.querySelector<HTMLElement>('[data-example-speaker]')
      if (sp) sp.classList.add('sr-only')
      const txt = callout.querySelector<HTMLElement>('[data-line-text]')?.textContent ?? callout.querySelector('.eb-example-line-source')?.textContent ?? ''
      if (txt.includes('\n') || txt.trim().length > 8) callout.dataset.sjBubbleGrow = 'true'
      if (callouts.length >= 2) callout.dataset.sjBubbleIdx = String(idx + 1)
    })
  }
  for (const colorBlock of el.querySelectorAll<HTMLElement>('[data-appearance="sj-item-bank-color"], [data-appearance="sj-bank-two-color"]')) {
    const inputs = Array.from(colorBlock.querySelectorAll<HTMLInputElement>('input[data-ebook-blank]'))
    inputs.forEach((inp, idx) => { inp.dataset.sjBlankColor = idx % 2 === 0 ? 'a' : 'b' })
  }
  for (const chat of el.querySelectorAll<HTMLElement>('[data-block-kind="dialogue"][data-appearance="sj-chat"]')) {
    const items = Array.from(chat.querySelectorAll<HTMLElement>('[data-sj-dialogue]'))
    const firstSp = items[0]?.querySelector('.sj-dialogue-speaker')?.textContent?.trim() ?? ''
    for (const item of items) {
      const sp = item.querySelector('.sj-dialogue-speaker')?.textContent?.trim() ?? ''
      item.dataset.sjChatSide = sp === firstSp ? 'right' : 'left'
    }
  }
  for (const heading of el.querySelectorAll<HTMLElement>('.sj-page-opener [data-block-kind="section-heading"] h1, .sj-page-opener [data-block-kind="section-heading"] h2')) {
    const lineHeight = Number.parseFloat(getComputedStyle(heading).lineHeight)
    const rect = heading.getBoundingClientRect()
    if (Number.isFinite(lineHeight) && lineHeight > 0 && rect.height > lineHeight * 1.45) {
      el.dataset.sjMultilineTitle = 'true'
    } else {
      delete el.dataset.sjMultilineTitle
    }
  }
  for (const given of el.querySelectorAll<HTMLElement>('.sj-frame-sj-review-sheet [data-given="true"]')) {
    const walker = document.createTreeWalker(given, NodeFilter.SHOW_TEXT)
    const nodes: Text[] = []
    while (walker.nextNode()) {
      const node = walker.currentNode as Text
      if (/_{3,}/.test(node.data) && !node.parentElement?.classList.contains('sr-only')) nodes.push(node)
    }
    for (const node of nodes) {
      const frag = document.createDocumentFragment()
      for (const part of node.data.split(/(_{3,})/)) {
        if (/^_{3,}$/.test(part)) {
          const blank = document.createElement('span')
          blank.dataset.sjReviewBlank = ''
          blank.dataset.sjBlank = ''
          blank.className = 'sj-review-blank'
          blank.setAttribute('aria-hidden', 'true')
          frag.appendChild(blank)
          const sr = document.createElement('span')
          sr.className = 'sr-only'
          sr.textContent = '빈칸'
          frag.appendChild(sr)
        } else if (part.length > 0) {
          frag.appendChild(document.createTextNode(part))
        }
      }
      node.parentNode?.replaceChild(frag, node)
    }
  }
  for (const part of el.querySelectorAll<HTMLElement>('[data-exercise-part]')) {
    const first = part.firstElementChild
    if (first instanceof HTMLElement && !first.querySelector('[id$="~prompt"]')) {
      first.dataset.sjEmptyPartHead = 'true'
    }
  }
  for (const oxBlock of el.querySelectorAll<HTMLElement>('[data-block-kind="exercise-choice"][data-appearance="sj-ox-chips"]')) {
    const items = Array.from(oxBlock.querySelectorAll<HTMLElement>('[data-choice-layout="binary-compact"]'))
    if (items.length > 0) {
      oxBlock.dataset.sjOxCount = String(items.length)
      const panel = items[0]!.parentElement
      if (panel instanceof HTMLElement) panel.dataset.sjOxPanel = 'true'
      for (const item of items) {
        const row = item.querySelector<HTMLElement>('[data-numbered-row]')
        const outer = row?.lastElementChild
        const body = outer?.childElementCount === 1 ? outer.firstElementChild : outer
        if (body instanceof HTMLElement) {
          body.dataset.sjOxBody = 'true'
          if (body.firstElementChild instanceof HTMLElement) body.firstElementChild.dataset.sjOxChip = 'true'
          if (body.lastElementChild instanceof HTMLElement && body.lastElementChild !== body.firstElementChild) {
            body.lastElementChild.dataset.sjOxBtns = 'true'
          }
        }
      }
    }
  }
  for (const icDlg of el.querySelectorAll<HTMLElement>('[data-appearance="sj-item-chips"] [data-fill-layout="dialogue"] .sj-example-body')) {
    for (const child of Array.from(icDlg.children)) {
      if (child instanceof HTMLElement) {
        child.dataset.sjIcFlat = 'true'
        for (const grand of Array.from(child.children)) {
          if (grand instanceof HTMLElement && !grand.hasAttribute('data-fill-lines')) {
            grand.dataset.sjIcFlat = 'true'
            for (const leaf of Array.from(grand.children)) {
              if (leaf instanceof HTMLElement && (leaf.hasAttribute('data-media-slot') || leaf.classList.contains('eb-image-placeholder') || leaf.querySelector('[data-media-slot], .eb-image-placeholder'))) {
                leaf.dataset.sjIcPic = 'true'
              }
            }
          }
        }
      }
    }
  }
  for (const gridLine of el.querySelectorAll<HTMLElement>('[data-fill-appearance="sj-grid-line"]')) {
    const walker = document.createTreeWalker(gridLine, NodeFilter.SHOW_TEXT)
    const nodes: Text[] = []
    while (walker.nextNode()) {
      const node = walker.currentNode as Text
      if (node.data.includes('×') && !node.parentElement?.classList.contains('sr-only')) nodes.push(node)
    }
    for (const node of nodes) {
      const frag = document.createDocumentFragment()
      const parts = node.data.split('×')
      parts.forEach((part, idx) => {
        if (part.length > 0) frag.appendChild(document.createTextNode(part))
        if (idx < parts.length - 1) {
          const mark = document.createElement('span')
          mark.className = 'sj-cross-mark sj-cross-prompt'
          const sr = document.createElement('span')
          sr.className = 'sr-only'
          sr.textContent = '×'
          mark.appendChild(sr)
          frag.appendChild(mark)
        }
      })
      node.parentNode?.replaceChild(frag, node)
    }
  }
  for (const arrowTbl of el.querySelectorAll<HTMLElement>('[data-block-kind="exercise-table"][data-appearance="sj-arrow-table"]')) {
    const firstTh = arrowTbl.querySelector<HTMLTableCellElement>('thead th:first-child')
    if (firstTh && !firstTh.querySelector('.sr-only')) {
      const sr = document.createElement('span')
      sr.className = 'sr-only'
      sr.textContent = firstTh.textContent ?? ''
      firstTh.textContent = ''
      firstTh.appendChild(sr)
    }
  }
  let disposed = false
  const updatePhoneShifts = () => {
    if (disposed) return
    const elWidth = el.getBoundingClientRect().width
    const grids = Array.from(el.querySelectorAll<HTMLElement>('.sj-phones-grid'))
    if (elWidth < 640) {
      for (const grid of grids) {
        grid.style.removeProperty('--sj-phone-shift')
        grid.style.removeProperty('--sj-phone-gloss-pad')
      }
      return
    }
    const pt = elWidth / 532.913
    for (const grid of grids) {
      const units = Array.from(grid.querySelectorAll<HTMLElement>('.sj-phone-unit'))
      let maxShift = 0
      for (const unit of units) {
        const q = unit.querySelector<HTMLElement>('.sj-phone-turn-q')
        if (!q) continue
        const uRect = unit.getBoundingClientRect()
        const qRect = q.getBoundingClientRect()
        if (uRect.width === 0 || qRect.height === 0) continue
        const overlap = qRect.bottom + 14.5 * pt - (uRect.top + 66.3 * pt)
        if (overlap > maxShift) maxShift = overlap
      }
      const appliedShift = maxShift > 1 ? Math.ceil(maxShift) : 0
      if (appliedShift > 0) grid.style.setProperty('--sj-phone-shift', `${String(appliedShift)}px`)
      else grid.style.removeProperty('--sj-phone-shift')
      let maxGlossPad = 0
      for (const unit of units) {
        const uRect = unit.getBoundingClientRect()
        if (uRect.width === 0) continue
        const baseGloss = uRect.top + 120 * pt + appliedShift
        const q = unit.querySelector<HTMLElement>('.sj-phone-turn-q')
        const a = unit.querySelector<HTMLElement>('.sj-phone-turn-a')
        if (q) {
          const gq = q.getBoundingClientRect().bottom + 14.5 * pt - baseGloss
          if (gq > maxGlossPad) maxGlossPad = gq
        }
        if (a) {
          const ga = a.getBoundingClientRect().bottom + 14 * pt - baseGloss
          if (ga > maxGlossPad) maxGlossPad = ga
        }
      }
      if (maxGlossPad > 1) grid.style.setProperty('--sj-phone-gloss-pad', `${String(Math.ceil(maxGlossPad))}px`)
      else grid.style.removeProperty('--sj-phone-gloss-pad')
    }
  }
  updatePhoneShifts()
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    void document.fonts.ready.then(() => updatePhoneShifts())
  }
  if (typeof ResizeObserver !== 'undefined' && el.querySelector('.sj-phones-grid')) {
    const ro = new ResizeObserver(() => updatePhoneShifts())
    for (const node of el.querySelectorAll<HTMLElement>('.sj-phone-turn-q, .sj-phone-turn-a')) ro.observe(node)
    return () => {
      disposed = true
      ro.disconnect()
    }
  }
  return () => { disposed = true }
}
