// Runs in the page: boxes that hide their overflow and cut a child the reader cannot reach.
// A child inside a frame of its own that swipes (a wide table) is reachable, so the frame is judged instead.
export function measureClippedBoxes() {
  const root = document.querySelector('[data-book]') ?? document
  const overflowOf = (node) => getComputedStyle(node).overflowX
  const swipesInside = (node, box) => {
    for (let up = node.parentElement; up !== null && up !== box; up = up.parentElement) {
      if (['auto', 'scroll'].includes(overflowOf(up))) return true
    }
    return false
  }
  const clipped = []
  for (const el of root.querySelectorAll('*')) {
    if (!['hidden', 'clip'].includes(overflowOf(el)) || el.clientWidth === 0 || el.closest('.sr-only')) continue
    const box = el.getBoundingClientRect()
    const cut = [...el.querySelectorAll('*')].find((child) => {
      const r = child.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || child.closest('.sr-only')) return false
      if (['absolute', 'fixed'].includes(getComputedStyle(child).position)) return false
      return (r.right > box.right + 1 || r.left < box.left - 1) && !swipesInside(child, el)
    })
    if (cut) clipped.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} > ${(cut.textContent ?? '').trim().slice(0, 30)}`)
  }
  return clipped
}
