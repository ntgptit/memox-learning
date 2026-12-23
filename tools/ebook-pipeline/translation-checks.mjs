// translation-checks.mjs — measuring rules for translations, in the crafted page and in reading mode, plus what only reading mode needs.
// `measureTranslations` and `measureReadingMode` run inside the page and must stay self-contained: page.evaluate serialises them.

const BLANK_MARK = /\{\{blank(?::[^}]*)?\}\}/g
const words = (text) => text.replace(BLANK_MARK, ' ').replace(/[^\p{L}\p{N}]+/gu, '')

/** Translations of sentences (`item:` keys) that say more than their blanks and differ from the printed sentence. */
export function extractSentenceTranslations(doc, translations) {
  const out = []
  const walk = (node, pageId) => {
    if (Array.isArray(node)) return node.forEach((child) => walk(child, pageId))
    if (node === null || typeof node !== 'object') return
    if (node.kind === 'exercise-fill') {
      const items = [...(node.payload.items ?? []), ...(node.payload.groups ?? []).flatMap((group) => group.items ?? [])]
      for (const item of items) {
        const text = translations[`item:${item.itemId}`]
        if (typeof text !== 'string' || !Array.isArray(item.segments)) continue
        const printed = words(item.segments.map((segment) => (segment.kind === 'text' ? segment.text : '')).join(' '))
        if (words(text) !== '' && words(text) !== printed) out.push({ pageId, blockId: node.blockId, itemId: item.itemId, words: words(text) })
      }
    }
    Object.values(node).forEach((child) => walk(child, pageId))
  }
  for (const page of doc.pages ?? []) walk(page.blocks ?? [], page.pageId)
  return out
}

/** Runs in the page: presses every translation button, then looks for what the learner should now see. */
export async function measureTranslations({ list, lang }) {
  const errors = []
  let count = 0
  const shown = (n) => n.getClientRects().length > 0 && !n.closest('.sr-only')
  const strip = (text) => text.replace(/[^\p{L}\p{N}]+/gu, '')
  const settle = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  const translated = (root) => [...root.querySelectorAll(`[lang="${lang}"]`)].filter(shown)
  const placeOf = (n) => n.closest('[data-block]')?.dataset.block ?? n.closest('[data-page-id]')?.dataset.pageId ?? '?'
  const buttons = () => [...document.querySelectorAll('[data-page-id] button[aria-pressed]')].filter((b) => shown(b) && /translation|bản dịch/i.test(b.textContent))

  for (const button of buttons()) {
    if (button.getAttribute('aria-pressed') === 'true') continue
    const page = button.closest('[data-page-id]')
    const before = translated(page).length
    button.click()
    await settle()
    count += 1
    if (translated(page).length <= before) errors.push(`${placeOf(button)} [${lang}] nút bản dịch không hiện thêm gì`)
  }

  for (const want of list) {
    const block = document.querySelector(`[data-page-id="${want.pageId}"] [data-block="${want.blockId}"]`) ?? document.querySelector(`[data-page-id="${want.pageId}"]`)
    count += 1
    if (!block || !translated(block).some((n) => strip(n.textContent).includes(want.words))) errors.push(`${want.blockId} [${lang}] bản dịch của câu ${want.itemId} không hiện`)
  }

  for (const n of translated(document)) {
    if (!n.closest('[data-page-id]') || n.parentElement.closest(`[lang="${lang}"]`)) continue
    const text = n.textContent.trim()
    const source = n.previousElementSibling
    if (text === '' || source === null || source.getAttribute('lang') === lang) continue
    count += 1
    if (source.textContent.trim() === text) errors.push(`${placeOf(n)} [${lang}] bản dịch lặp lại chữ gốc "${text.slice(0, 40)}"`)
  }

  // Unnamed blanks of one translation are equally wide: a narrow one has lost its bracket
  for (const n of translated(document).filter((x) => x.closest('[data-page-id]'))) {
    const blanks = [...n.querySelectorAll('[data-inline-blank=""]')].filter((b) => b.closest(`[lang="${lang}"]`) === n)
    if (blanks.length < 2) continue
    const widths = blanks.map((b) => b.getBoundingClientRect().width)
    count += 1
    if (Math.max(...widths) - Math.min(...widths) > 2) errors.push(`${placeOf(n)} [${lang}] chỗ trống trong một lời dịch rộng khác nhau: ${widths.map(Math.round).join(', ')}`)
  }

  for (const button of buttons()) if (button.getAttribute('aria-pressed') === 'true') button.click()
  await settle()
  return { count, errors: [...new Set(errors)] }
}

/** Runs in the page, reading mode: nothing leaves the page, and the picture an exercise asks about can be read. */
export function measureReadingMode() {
  const errors = []
  let count = 0
  for (const page of document.querySelectorAll('[data-page-id]')) {
    count += 1
    const over = page.scrollWidth - page.clientWidth
    if (over > 1) errors.push(`${page.dataset.pageId} [đọc] tràn ngang ${over}px`)
  }
  for (const pic of document.querySelectorAll('[data-page-id] [data-media-size]')) {
    const box = pic.getBoundingClientRect()
    count += 1
    if (box.width < 80 || box.height < 40) errors.push(`${pic.dataset.mediaSlot} [đọc] tranh của mục chỉ còn ${Math.round(box.width)}×${Math.round(box.height)}px`)
    if (pic.tagName === 'IMG' && getComputedStyle(pic).objectFit !== 'contain') errors.push(`${pic.dataset.mediaSlot} [đọc] tranh của mục bị cắt mép`)
  }
  return { count, errors: [...new Set(errors)] }
}
