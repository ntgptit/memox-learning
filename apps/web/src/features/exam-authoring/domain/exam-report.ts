export interface QuestionRate {
  ref: string
  number: number
  correct: number
  answered: number
  rate: number | null
}

export const HARD_RATE = 0.5

export function questionRates(questions: Readonly<Record<string, { answered: number; correct: number }>>, firstNumber = 1): QuestionRate[] {
  return Object.entries(questions)
    .map(([ref, row]) => ({ ref, number: Number(ref.slice(1)) + firstNumber - 1, correct: row.correct, answered: row.answered, rate: row.answered > 0 ? row.correct / row.answered : null }))
    .sort((a, b) => a.number - b.number)
}
