export type DeckStatus = 'draft' | 'review' | 'published' | 'archived'

export interface DeckDraft {
  id: string | null
  firstLanguageId: number
  secondLanguageId: number
  firstName: string
  secondName: string
  description: string
  sourceId: string
  tagIds: readonly string[]
  parentId: string | null
}

export interface CardDraft {
  id: string | null
  firstText: string
  firstTranscription: string
  firstExample: string
  firstNote: string
  secondText: string
  secondTranscription: string
  secondExample: string
  secondNote: string
}

export interface StatusStep {
  to: DeckStatus
  adminOnly: boolean
}

const STEPS: Readonly<Record<DeckStatus, readonly StatusStep[]>> = {
  draft: [{ to: 'review', adminOnly: false }],
  review: [{ to: 'published', adminOnly: true }, { to: 'draft', adminOnly: false }],
  published: [{ to: 'archived', adminOnly: true }, { to: 'draft', adminOnly: true }],
  archived: [{ to: 'draft', adminOnly: true }],
}

export function statusSteps(status: DeckStatus): readonly StatusStep[] {
  return STEPS[status]
}

export function canTakeStep(step: StatusStep, isAdmin: boolean): boolean {
  return !step.adminOnly || isAdmin
}

export function deckTitle(deck: { firstName: string; secondName: string }): string {
  return deck.firstName.trim() !== '' ? deck.firstName : deck.secondName
}

export type DeckProblem = 'name' | 'source' | 'languages'

export function deckProblems(draft: DeckDraft): DeckProblem[] {
  const problems: DeckProblem[] = []
  if (draft.firstName.trim() === '' && draft.secondName.trim() === '') problems.push('name')
  if (draft.sourceId === '') problems.push('source')
  if (draft.firstLanguageId === draft.secondLanguageId) problems.push('languages')
  return problems
}

export type CardProblem = 'firstText' | 'secondText'

export function cardProblems(draft: CardDraft): CardProblem[] {
  const problems: CardProblem[] = []
  if (draft.firstText.trim() === '') problems.push('firstText')
  if (draft.secondText.trim() === '') problems.push('secondText')
  return problems
}

export const BLANK_CARD: CardDraft = {
  id: null, firstText: '', firstTranscription: '', firstExample: '', firstNote: '', secondText: '', secondTranscription: '', secondExample: '', secondNote: '',
}
