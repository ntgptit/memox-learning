import type { FormMode } from '../domain/assignment-form'

export interface AssignableExam {
  versionId: string
  title: string
  formatName: string
  questionCount: number
  minutes: number
  mode: FormMode
}
