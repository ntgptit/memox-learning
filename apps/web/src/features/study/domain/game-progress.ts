import type { NewLearningState } from './session-state'

type ProgressFields = Pick<NewLearningState, 'queue' | 'steps' | 'currentStep' | 'results' | 'replayQueue' | 'learned'>

export function sessionLearningPercent(state: ProgressFields): number {
  const cardsPerGame = state.queue.length
  const total = cardsPerGame * state.steps.length
  if (total === 0) return 0
  const gamesDone = Math.max(state.steps.indexOf(state.currentStep), 0)
  return Math.min(100, Math.floor((100 * (gamesDone * cardsPerGame + passedInCurrentGame(state))) / total))
}

function passedInCurrentGame(state: ProgressFields): number {
  const inQueue = new Set(state.queue)
  if (state.currentStep === state.steps.at(-1)) return state.learned.filter((cardId) => inQueue.has(cardId)).length
  const answered = state.results[state.currentStep] ?? {}
  const waiting = new Set(state.replayQueue)
  return state.queue.filter((cardId) => cardId in answered && !waiting.has(cardId)).length
}
