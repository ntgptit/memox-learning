// text-contrast-checks.mjs — every visible text of a chapter must stand out from the colour behind it, on light and on dark
// paper. A colour rule of the whole series (muted translations, pale marks in dark table heads) can land on a box whose
// background another rule paints: neither rule is wrong alone, so only the drawn pair shows it.
// `measureTextContrast` runs inside the page: it must stay self-contained (page.evaluate serialises it).

/** Below this ratio the text cannot be read at any size (WCAG asks 3:1 of large text). */
export const MIN_TEXT_CONTRAST = 3

export function measureTextContrast({ min }) {
  const errors = []
  let count = 0
  const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  const cache = new Map()
  const rgba = (value) => {
    if (!cache.has(value)) {
      canvas.clearRect(0, 0, 1, 1)
      canvas.fillStyle = value
      canvas.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data
      cache.set(value, [r, g, b, a / 255])
    }
    return cache.get(value)
  }
  const over = (top, below, alpha = top[3]) => [0, 1, 2].map((i) => top[i] * alpha + below[i] * (1 - alpha))
  const luminance = (c) => {
    const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }
  // A brush stroke, a circle or a picture behind the text is not a background colour: this rule cannot judge it
  const drawn = (el) =>
    getComputedStyle(el).backgroundImage !== 'none' ||
    el.querySelector(':scope > svg') !== null ||
    ['::before', '::after'].some((pseudo) => {
      const s = getComputedStyle(el, pseudo)
      return s.content !== 'none' && s.content !== 'normal' && (s.backgroundImage !== 'none' || rgba(s.backgroundColor)[3] > 0)
    })
  const onPicture = (el) => {
    const box = el.getBoundingClientRect()
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2]
    return [...(el.closest('[data-block]')?.querySelectorAll('img') ?? [])].some((img) => {
      const r = img.getBoundingClientRect()
      return x > r.left && x < r.right && y > r.top && y < r.bottom
    })
  }
  const backdrop = (el) => {
    const layers = []
    const picture = onPicture(el)
    let opacity = 1
    for (let node = el; node; node = node.parentElement) {
      const s = getComputedStyle(node)
      const colour = rgba(s.backgroundColor)
      if (colour[3] > 0) layers.push(colour)
      if (colour[3] === 1) return { opacity, colour: layers.reverse().reduce((below, layer) => over(layer, below), [255, 255, 255]) }
      if (picture || drawn(node)) return null
      opacity *= Number(s.opacity)
    }
    return { opacity, colour: layers.reverse().reduce((below, layer) => over(layer, below), [255, 255, 255]) }
  }
  const SKIP = 'svg, .sr-only, [aria-hidden="true"], button:disabled, [aria-disabled="true"], [data-disabled]'
  const html = document.documentElement
  // A colour that is still fading to the other theme would be measured halfway
  const still = Object.assign(document.createElement('style'), { textContent: '*, *::before, *::after { transition: none !important }' })
  document.head.append(still)
  const wasDark = html.classList.contains('dark')
  const seen = new Set()
  for (const dark of [false, true]) {
    html.classList.toggle('dark', dark)
    for (const page of document.querySelectorAll('[data-page-id]')) {
      const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const text = walker.currentNode.data.trim()
        const el = walker.currentNode.parentElement
        if (!text || el.closest(SKIP) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        const box = el.getBoundingClientRect()
        if (box.width < 2 || box.height < 2) continue
        const ink = rgba(getComputedStyle(el).color)
        // Transparent on purpose: a shape is drawn in place of the sign
        const behind = ink[3] === 0 ? null : backdrop(el)
        if (!behind) continue
        count += 1
        const got = ratio(over(ink, behind.colour, ink[3] * behind.opacity), behind.colour)
        if (got >= min) continue
        const id = el.closest('[data-block]')?.dataset.block ?? page.dataset.pageId
        const key = `${id} ${dark} ${el.tagName} ${got.toFixed(1)}`
        if (seen.has(key)) continue
        seen.add(key)
        errors.push(`${id} chữ chìm trên nền ${dark ? 'tối' : 'sáng'}: “${text.slice(0, 24)}” ${got.toFixed(2)}:1, cần ${min}:1`)
      }
    }
  }
  html.classList.toggle('dark', wasDark)
  still.remove()
  return { count, errors }
}
