import type { ExamListItem } from './exam-list-row'
import type { OpenAttemptItem } from './open-attempt-row'

export type ExamHubStageItem = { kind: 'resume'; attempt: OpenAttemptItem; others: number } | { kind: 'newest'; exam: ExamListItem }
