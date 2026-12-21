import { DEFAULT_FILL_SEPARATORS, DEFAULT_RECALL_TIMER_SECONDS, RECALL_TIMER_MIN_SECONDS } from '@/features/preferences'

import type { FillMatchOptions } from './fill-answer'

export interface GameOptions {
  recallTimerSeconds: number
  fillMatchOptions: Omit<FillMatchOptions, 'lang'>
}

export function gameOptions(values: { recallTimerSeconds: number; fillSeparators: readonly string[]; fillCaseByLanguage?: Readonly<Record<string, boolean>> }): GameOptions {
  return {
    recallTimerSeconds: values.recallTimerSeconds >= RECALL_TIMER_MIN_SECONDS ? values.recallTimerSeconds : DEFAULT_RECALL_TIMER_SECONDS,
    fillMatchOptions: {
      separators: values.fillSeparators,
      ...(values.fillCaseByLanguage === undefined ? {} : { caseByLanguage: values.fillCaseByLanguage }),
    },
  }
}

export const DEFAULT_GAME_OPTIONS: GameOptions = gameOptions({
  recallTimerSeconds: DEFAULT_RECALL_TIMER_SECONDS,
  fillSeparators: DEFAULT_FILL_SEPARATORS,
})
