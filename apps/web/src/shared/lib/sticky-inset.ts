export function stickyInset(): number {
  let inset = 0
  for (const bar of document.querySelectorAll('[data-slot="sticky-bar"][data-side="top"]')) {
    const box = bar.getBoundingClientRect()
    if (box.height > 0 && box.top <= box.height) inset = Math.max(inset, box.bottom)
  }
  return inset
}
