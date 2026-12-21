import type { HomeResumeSession, StudyTarget } from './home-plan'

export type HomeLink =
  | { to: '/study/today' | '/decks' | '/classes' | '/ebooks' | '/stories' | '/exams' | '/exams/history' | '/curated' | '/stats' }
  | { to: '/decks/$deckId/review' | '/decks/$deckId/learn' | '/curated/$deckId'; params: { deckId: string } }
  | { to: '/decks/learn'; search: { first: number; second: number } }
  | { to: '/exams/attempts/$attemptId'; params: { attemptId: string } }
  | { to: '/exams/$examId'; params: { examId: string }; search?: { assignment: string } }

export function studyLink(target: StudyTarget, mode: 'review' | 'learn'): HomeLink {
  if (target.kind === 'today') return { to: '/study/today' }
  return mode === 'review' ? { to: '/decks/$deckId/review', params: { deckId: target.deckId } } : { to: '/decks/$deckId/learn', params: { deckId: target.deckId } }
}

export function resumeLink(session: HomeResumeSession): HomeLink {
  if (session.deckId !== null) return { to: '/decks/$deckId/learn', params: { deckId: session.deckId } }
  const pair = session.languagePair
  return pair === null ? { to: '/decks' } : { to: '/decks/learn', search: { first: pair.firstLanguageId, second: pair.secondLanguageId } }
}
