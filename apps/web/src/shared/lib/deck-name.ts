export function deckDisplayName(deck: { firstName: string; secondName: string }): string {
  return deck.firstName.trim() !== '' ? deck.firstName : deck.secondName
}
