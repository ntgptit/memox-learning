import { useFirstRunHint, type HintAccount } from './use-first-run-hint'

export function useSpeechRateHint(blocked: boolean, force = false, account?: HintAccount): [boolean, () => void] {
  const hint = useFirstRunHint({ preference: 'game.speech_rate_hint_seen', storageKey: 'studybloom.speech-rate-hint', ...(account === undefined ? {} : { account }), blocked, force })
  return [hint.shown, hint.dismiss]
}
