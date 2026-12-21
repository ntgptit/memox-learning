import type { HomeNext } from './home-plan'

export type NextCardSource = { kind: 'card'; cardId: string; deckName: string } | { kind: 'first-new'; deckId: string; deckName: string }

export function nextCardSource(next: HomeNext, dueCoverOf: (deckId: string) => string | null): NextCardSource | null {
  if (next.kind === 'resume') return next.session.cardId == null ? null : { kind: 'card', cardId: next.session.cardId, deckName: next.session.deckName ?? '' }
  if (next.kind !== 'review' && next.kind !== 'learn') return null
  const top = next.decks[0]
  if (top === undefined) return null
  if (next.kind === 'learn') return { kind: 'first-new', deckId: top.id, deckName: top.name }
  const cardId = dueCoverOf(top.id)
  return cardId === null ? null : { kind: 'card', cardId, deckName: top.name }
}
