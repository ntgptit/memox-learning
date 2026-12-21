import { useFirstRunHint, type HintAccount } from './use-first-run-hint'

export function useReviewSwipeHint(force = false, account?: HintAccount, enabled = true): [boolean, () => void, boolean] {
  const hint = useFirstRunHint({ preference: 'game.review.swipe_hint_seen', storageKey: 'studybloom.review-swipe-hint', ...(account === undefined ? {} : { account }), blocked: !enabled, force })
  return [hint.shown, hint.dismiss, hint.settled]
}
