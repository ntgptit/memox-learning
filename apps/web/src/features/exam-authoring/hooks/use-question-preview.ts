import { createContext, use, type ReactNode } from 'react'

import type { PreviewStep } from '../domain/group-flow'

export interface QuestionPreviewInput {
  step: PreviewStep
  mediaUrls: Readonly<Record<string, string>>
  revealedAnswer: number | null
}

export type QuestionPreviewRenderer = (input: QuestionPreviewInput) => ReactNode

export const QuestionPreviewContext = createContext<QuestionPreviewRenderer | null>(null)

export function useQuestionPreview(): QuestionPreviewRenderer | null {
  return use(QuestionPreviewContext)
}
