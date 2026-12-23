import { capsuleAudioStrategy } from './audio-capsule.tsx'
import { screenChartStrategy } from './chart-screen.tsx'
import type { EbookStrategies } from './contracts.ts'
import { lockOnCheckBehavior } from './exercise-behavior.ts'
import { stackedPageLayout } from './page-layout.tsx'
import { textbookQuestionStrategy } from './question-textbook.tsx'
import { notebookWriteStrategy } from './write-notebook.tsx'

export const defaultStrategies: EbookStrategies = Object.freeze({
  pageLayout: stackedPageLayout,
  chart: screenChartStrategy,
  question: textbookQuestionStrategy,
  exerciseBehavior: lockOnCheckBehavior,
  writeSurface: notebookWriteStrategy,
  audioTrigger: capsuleAudioStrategy,
})

export const readingStrategies: EbookStrategies = defaultStrategies
export const textbookStrategies: EbookStrategies = defaultStrategies
