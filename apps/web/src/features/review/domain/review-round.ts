export interface ReviewRoundState {
  readonly queue: readonly string[]
  readonly position: number
  readonly replayQueue: readonly string[]
  readonly current: string | null
  readonly everWrong: ReadonlySet<string>
  readonly firstOutcome: Readonly<Record<string, ReviewAnswerKind>>
}

export type ReviewAnswerKind = 'correct' | 'wrong'

export interface ReviewAttempt {
  cardId: string
  outcome: ReviewAnswerKind
  stay: boolean
  countDay?: boolean
}

export interface ReviewAttemptResult {
  state: ReviewRoundState
  record: 'full' | 'day_only' | 'none'
  finished: boolean
}

export function startReviewRound(queue: readonly string[]): ReviewRoundState {
  return { queue: [...queue], position: 0, replayQueue: [], current: queue[0] ?? null, everWrong: new Set(), firstOutcome: {} }
}

export function answerInRound(state: ReviewRoundState, attempt: ReviewAttempt): ReviewAttemptResult {
  const { cardId, outcome, stay } = attempt
  if (state.current === null || state.current !== cardId) {
    throw new RangeError(`Card ${cardId} is not the card being asked (${state.current ?? 'none'})`)
  }
  const wasWrong = state.everWrong.has(cardId)
  const record = !wasWrong ? 'full' : attempt.countDay === false ? 'none' : 'day_only'
  const wrong = outcome === 'wrong'
  const firstOutcome = cardId in state.firstOutcome ? state.firstOutcome : { ...state.firstOutcome, [cardId]: outcome }
  const everWrong = wrong && !wasWrong ? new Set(state.everWrong).add(cardId) : state.everWrong
  const replayQueue = wrong && !state.replayQueue.includes(cardId) ? [...state.replayQueue, cardId] : state.replayQueue
  const answered = { ...state, firstOutcome, everWrong, replayQueue }
  if (stay) return { state: answered, record, finished: false }
  const next = moveOn(answered)
  return { state: next, record, finished: next.current === null }
}

function moveOn(state: ReviewRoundState): ReviewRoundState {
  const position = Math.min(state.position + 1, state.queue.length)
  if (state.position < state.queue.length && position < state.queue.length) {
    return { ...state, position, current: state.queue[position] ?? null }
  }
  const [head, ...rest] = state.replayQueue
  return { ...state, position: state.queue.length, replayQueue: rest, current: head ?? null }
}

export type ForgetGame = 'guess' | 'recall' | 'fill'

export function forgetInRound(state: ReviewRoundState, cardId: string, game: ForgetGame): { state: ReviewRoundState; finished: boolean } {
  if (state.current === null || state.current !== cardId) {
    throw new RangeError(`Card ${cardId} is not the card being asked (${state.current ?? 'none'})`)
  }
  const firstOutcome = cardId in state.firstOutcome ? state.firstOutcome : { ...state.firstOutcome, [cardId]: 'wrong' as const }
  const replayQueue = game === 'fill' ? state.replayQueue.filter((id) => id !== cardId) : state.replayQueue
  const next = moveOn({ ...state, firstOutcome, replayQueue })
  return { state: next, finished: next.current === null }
}

export function roundProgress(state: ReviewRoundState): { shown: number; total: number } {
  const total = state.queue.length
  return { shown: state.position < total ? state.position + 1 : total, total }
}

export function roundScore(state: ReviewRoundState): { remembered: number; forgot: number } {
  const outcomes = Object.values(state.firstOutcome)
  const remembered = outcomes.filter((outcome) => outcome === 'correct').length
  return { remembered, forgot: outcomes.length - remembered }
}
