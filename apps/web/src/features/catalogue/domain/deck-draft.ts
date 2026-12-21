import { isIllustrationKey } from '@/shared/lib/illustration-key'
import { optionalText } from '@/shared/lib/optional-text'
import { err, ok, type Result } from '@/shared/lib/result'

export interface DeckDraft {
  firstName: string
  secondName: string
  firstLanguageId: number
  secondLanguageId: number
  parentId: string | null
  author?: string | null
  place?: string | null
  note?: string | null
  link?: string | null
  illustrationKey?: number | null
}

export interface NormalizedDeckDraft {
  firstName: string
  secondName: string
  firstLanguageId: number
  secondLanguageId: number
  parentId: string | null
  author: string | null
  place: string | null
  note: string | null
  link: string | null
  illustrationKey: number | null
}

export type DeckDraftIssue = 'name_required' | 'name_too_long' | 'first_language_required' | 'second_language_required'

export const DECK_NAME_MAX_LENGTH = 120

function isLanguageId(value: number): boolean {
  return Number.isInteger(value) && value > 0
}

export function deckNameLength(name: string): number {
  return [...name].length
}

export function normalizeDeckDraft(draft: DeckDraft): Result<NormalizedDeckDraft, DeckDraftIssue[]> {
  const firstName = draft.firstName.trim()
  const secondName = draft.secondName.trim()
  const issues: DeckDraftIssue[] = []
  if (firstName === '' && secondName === '') issues.push('name_required')
  if (deckNameLength(firstName) > DECK_NAME_MAX_LENGTH || deckNameLength(secondName) > DECK_NAME_MAX_LENGTH) issues.push('name_too_long')
  if (!isLanguageId(draft.firstLanguageId)) issues.push('first_language_required')
  if (!isLanguageId(draft.secondLanguageId)) issues.push('second_language_required')
  if (issues.length > 0) return err(issues)

  return ok({
    firstName,
    secondName,
    firstLanguageId: draft.firstLanguageId,
    secondLanguageId: draft.secondLanguageId,
    parentId: draft.parentId,
    author: optionalText(draft.author),
    place: optionalText(draft.place),
    note: optionalText(draft.note),
    link: optionalText(draft.link),
    illustrationKey: isIllustrationKey(draft.illustrationKey) ? draft.illustrationKey : null,
  })
}

export { deckDisplayName } from '@/shared/lib/deck-name'
