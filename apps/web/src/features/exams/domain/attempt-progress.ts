export interface AttemptProgress {
  answered: number
  total: number
  percent: number
}

export function attemptProgress(answered: number, total: number): AttemptProgress {
  const questions = Math.max(0, Math.trunc(total) || 0)
  const done = Math.min(Math.max(0, Math.trunc(answered) || 0), questions)
  return { answered: done, total: questions, percent: questions === 0 ? 0 : (100 * done) / questions }
}
