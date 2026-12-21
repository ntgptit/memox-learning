import { filterByOutcome, type ReviewFilter } from '../domain/result-summary'

interface Graded {
  number: number
  answered: boolean
  correct: boolean
}

export function reviewPlace(questions: readonly Graded[], filter: ReviewFilter, bookmarked: ReadonlySet<number>, asked: number | undefined): { numbers: number[]; position: number } {
  const kept = filter === 'bookmarked' ? questions.filter((question) => bookmarked.has(question.number)) : filterByOutcome(questions, filter)
  const numbers = kept.map((question) => question.number)
  if (numbers.length === 0) return { numbers, position: -1 }
  const found = asked === undefined ? -1 : numbers.indexOf(asked)
  return { numbers, position: Math.max(found, 0) }
}
