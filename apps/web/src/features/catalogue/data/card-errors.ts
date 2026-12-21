import { DomainError } from '@/shared/lib/errors'

import type { CardDraftIssue, CardSideName } from '../domain/card-draft'

export class InvalidCardError extends DomainError {
  readonly code = 'card.invalid'
  readonly issues: CardDraftIssue[]

  constructor(issues: CardDraftIssue[]) {
    super(`Invalid card: ${issues.join(', ')}`)
    this.issues = issues
  }
}

export class CardNotFoundError extends DomainError {
  readonly code = 'card.not_found'

  constructor(cardId: string) {
    super(`Card ${cardId} does not exist locally`)
  }
}

export class DeckLanguageMismatchError extends DomainError {
  readonly code = 'card.deck_language_mismatch'

  constructor(cardId: string, deckId: string) {
    super(`Card ${cardId} cannot move to deck ${deckId}: different language pair`)
  }
}

export class CopyToSameDeckError extends DomainError {
  readonly code = 'card.copy_same_deck'

  constructor(cardId: string) {
    super(`Card ${cardId} is already in the target deck`)
  }
}

export class DeckHasSubDecksError extends DomainError {
  readonly code = 'card.deck_has_sub_decks'

  constructor(deckId: string) {
    super(`Deck ${deckId} has sub-decks, so it cannot hold cards`)
  }
}

export class GenderNotAllowedError extends DomainError {
  readonly code = 'card.gender_not_allowed'

  constructor(side: CardSideName, genderId: number) {
    super(`Gender ${genderId} is not used by the ${side} language of this deck`)
  }
}
