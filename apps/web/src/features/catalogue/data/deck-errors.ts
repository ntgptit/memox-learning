import { DomainError } from '@/shared/lib/errors'

import type { DeckDraftIssue } from '../domain/deck-draft'

export class InvalidDeckError extends DomainError {
  readonly code = 'deck.invalid'
  readonly issues: DeckDraftIssue[]

  constructor(issues: DeckDraftIssue[]) {
    super(`Invalid deck: ${issues.join(', ')}`)
    this.issues = issues
  }
}

export class DeckNotFoundError extends DomainError {
  readonly code = 'deck.not_found'

  constructor(deckId: string) {
    super(`Deck ${deckId} does not exist locally`)
  }
}

export class DeckCycleError extends DomainError {
  readonly code = 'deck.cycle'

  constructor(deckId: string, parentId: string) {
    super(`Moving deck ${deckId} under ${parentId} would create a cycle`)
  }
}

export class DeckLanguagesLockedError extends DomainError {
  readonly code = 'deck.languagesLocked'

  constructor(deckId: string) {
    super(`Deck ${deckId} has sub-decks, so its languages cannot change`)
  }
}

export class DeckHasCardsError extends DomainError {
  readonly code = 'deck.has_cards'

  constructor(deckId: string) {
    super(`Deck ${deckId} has cards, so it cannot hold sub-decks`)
  }
}

export class UnknownLanguageError extends DomainError {
  readonly code = 'deck.unknown_language'

  constructor(languageId: number) {
    super(`Language ${languageId} is not in the catalogue`)
  }
}
