export const DECK_PAGE_SHELL = 'relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16'

export function DeckMist() {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-24 h-120 bg-linear-to-b from-muted/60 via-surface-tint/60 to-transparent" />
}
