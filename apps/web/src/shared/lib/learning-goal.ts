export const LEARNING_GOALS = ['exam', 'travel', 'work', 'study', 'hobby'] as const
export type LearningGoal = (typeof LEARNING_GOALS)[number]

export const MAX_DISPLAY_NAME = 60

export function isLearningGoal(value: string | null | undefined): value is LearningGoal {
  return value !== null && value !== undefined && (LEARNING_GOALS as readonly string[]).includes(value)
}

export interface ProfileDraft {
  displayName: string
  nativeLanguageId: string
  learningGoal: string
}

export function isValidDisplayName(name: string): boolean {
  const trimmed = name.trim()
  // eslint-disable-next-line no-control-regex
  return trimmed.length >= 1 && trimmed.length <= MAX_DISPLAY_NAME && !/[\u0000-\u001f\u007f]/.test(trimmed)
}

export function profileInput(draft: ProfileDraft): { displayName: string; nativeLanguageId: number | null; learningGoal: string | null } {
  return {
    displayName: draft.displayName.trim(),
    nativeLanguageId: draft.nativeLanguageId === '' ? null : Number(draft.nativeLanguageId),
    learningGoal: draft.learningGoal === '' ? null : draft.learningGoal,
  }
}

export function draftFromProfile(profile: { displayName: string | null; nativeLanguageId: number | null; learningGoal: string | null }): ProfileDraft {
  return {
    displayName: profile.displayName ?? '',
    nativeLanguageId: profile.nativeLanguageId === null ? '' : String(profile.nativeLanguageId),
    learningGoal: isLearningGoal(profile.learningGoal) ? profile.learningGoal : '',
  }
}
