import type { EbookExerciseBlock, EbookItemGradeStatus } from '../schema/index.ts'

export interface ExerciseQuestionGroupRef {
  readonly label: string
  readonly targetIds: readonly string[]
}

export interface ExerciseBehaviorStrategy {
  readonly id: string
  /** The check button while nothing can be checked: a disabled control, or one the keyboard can still reach. */
  readonly idleCheckButton: 'disabled' | 'reachable'
  readonly isItemLocked: (ctx: {
    readonly showCheckButton: boolean
    readonly isChecked: boolean
    readonly liveStatus: EbookItemGradeStatus | undefined
    readonly isRevealedWrong: boolean
  }) => boolean
  readonly canRevealWrongAnswers: (ctx: {
    readonly incorrectCheckedIds: readonly string[]
    readonly revealedWrongIds: ReadonlySet<string>
  }) => boolean
  readonly computeRevealUpdate: (ctx: {
    readonly incorrectCheckedIds: readonly string[]
    readonly revealedWrongIds: ReadonlySet<string>
    readonly questionGroups: readonly ExerciseQuestionGroupRef[]
  }) => { readonly nextRevealedIds: ReadonlySet<string>; readonly revealedCount: number } | null
  readonly isItemAnswerRevealed: (ctx: {
    readonly itemId: string
    readonly displayStatus: EbookItemGradeStatus | undefined
    readonly revealedWrongIds: ReadonlySet<string>
  }) => boolean
  readonly computeScoreOverride: (ctx: {
    readonly blockKind: EbookExerciseBlock['kind']
    readonly anyChecked: boolean
    readonly questionGroups: readonly ExerciseQuestionGroupRef[]
    readonly checkedIds: ReadonlySet<string>
    readonly liveStatusOf: (itemId: string) => EbookItemGradeStatus | undefined
  }) => { readonly correct: number; readonly total: number } | null
}
