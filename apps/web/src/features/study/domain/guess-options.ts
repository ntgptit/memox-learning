import { duplicateKey } from '@/features/catalogue'
import { shuffled } from '@/shared/lib/shuffle'

export const GUESS_MAX_OPTIONS = 5

export interface GuessOption {
  cardId: string
  text: string
}

export function buildGuessOptions(
  target: GuessOption,
  pool: readonly GuessOption[],
  random: () => number = Math.random,
  topUp: readonly GuessOption[] = [],
): GuessOption[] {
  const seen = new Set([duplicateKey(target.text)])
  const distractors: GuessOption[] = []
  for (const source of [pool, topUp]) {
    for (const option of shuffled(source, random)) {
      if (distractors.length === GUESS_MAX_OPTIONS - 1) break
      const key = duplicateKey(option.text)
      if (option.cardId === target.cardId || seen.has(key)) continue
      seen.add(key)
      distractors.push(option)
    }
  }
  return shuffled([target, ...distractors], random)
}

export function refreshGuessOptions(drawn: readonly GuessOption[], target: GuessOption, pool: readonly GuessOption[]): GuessOption[] {
  const texts = new Map([...pool, target].map((option) => [option.cardId, option.text]))
  const answerKey = duplicateKey(target.text)
  return drawn
    .map((option) => ({ cardId: option.cardId, text: texts.get(option.cardId) ?? option.text }))
    .filter((option) => option.cardId === target.cardId || duplicateKey(option.text) !== answerKey)
}
