export type ExamKind = 'test' | 'practice'

export function examKindOf(value: unknown): ExamKind {
  if (value === 'practice') return 'practice'
  return 'test'
}
