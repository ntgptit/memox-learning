import type { AudioMode, ExamKind } from '../domain/exam-authoring'

export interface ExamInfo {
  title: string
  code: string
  audioMode: AudioMode | null
  kind: ExamKind
}
