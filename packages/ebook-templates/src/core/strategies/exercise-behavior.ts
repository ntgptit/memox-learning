import type { ExerciseBehaviorStrategy } from './contracts.ts'

export const lockOnCheckBehavior: ExerciseBehaviorStrategy = {
  id: 'lock-on-check',
  idleCheckButton: 'disabled',
  isItemLocked: ({ showCheckButton, isChecked }) => showCheckButton && isChecked,
  canRevealWrongAnswers: () => false,
  computeRevealUpdate: () => null,
  isItemAnswerRevealed: () => false,
  computeScoreOverride: () => null,
}

export const retryThenRevealBehavior: ExerciseBehaviorStrategy = {
  id: 'retry-then-reveal',
  idleCheckButton: 'reachable',
  isItemLocked: ({ showCheckButton, isChecked, liveStatus, isRevealedWrong }) => {
    if (!showCheckButton || !isChecked) return false
    return liveStatus !== 'incorrect' || isRevealedWrong
  },
  canRevealWrongAnswers: ({ incorrectCheckedIds, revealedWrongIds }) =>
    incorrectCheckedIds.some((id) => !revealedWrongIds.has(id)),
  computeRevealUpdate: ({ incorrectCheckedIds, revealedWrongIds, questionGroups }) => {
    if (incorrectCheckedIds.length === 0) return null
    const nextRevealedIds = new Set(revealedWrongIds)
    const newlyRevealedIds = new Set<string>()
    for (const id of incorrectCheckedIds) {
      if (!nextRevealedIds.has(id)) {
        nextRevealedIds.add(id)
        newlyRevealedIds.add(id)
      }
    }
    const countSource = newlyRevealedIds.size > 0 ? newlyRevealedIds : nextRevealedIds
    const revealedQuestions =
      questionGroups.length > 0
        ? questionGroups.filter((group) => group.targetIds.some((id) => countSource.has(id))).length
        : countSource.size
    return {
      nextRevealedIds,
      revealedCount: revealedQuestions > 0 ? revealedQuestions : countSource.size,
    }
  },
  isItemAnswerRevealed: ({ itemId, displayStatus, revealedWrongIds }) =>
    revealedWrongIds.has(itemId) && displayStatus === 'incorrect',
  computeScoreOverride: ({ blockKind, anyChecked, questionGroups, checkedIds, liveStatusOf }) => {
    if (!anyChecked || blockKind !== 'exercise-fill') return null
    let totalQuestions = 0
    let correctQuestions = 0
    let hasMultiBlank = false
    for (const group of questionGroups) {
      if (group.targetIds.length > 1) hasMultiBlank = true
      if (group.targetIds.some((id) => liveStatusOf(id) === 'unavailable_media')) continue
      totalQuestions += 1
      if (group.targetIds.every((id) => checkedIds.has(id) && liveStatusOf(id) === 'correct')) {
        correctQuestions += 1
      }
    }
    if (!hasMultiBlank || totalQuestions === 0) return null
    return { correct: correctQuestions, total: totalQuestions }
  },
}
