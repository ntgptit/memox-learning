import { defineEbookKit } from '../../core/kit/builder.ts'
import type { EbookCoreKit, EbookOptionalCapabilities, EbookTemplateKit } from '../../core/kit/contract.ts'
import { capsuleAudioStrategy } from '../../core/strategies/audio-capsule.tsx'
import { screenChartStrategy } from '../../core/strategies/chart-screen.tsx'
import type { EbookStrategies } from '../../core/strategies/contracts.ts'
import { lockOnCheckBehavior } from '../../core/strategies/exercise-behavior.ts'
import { notebookWriteStrategy } from '../../core/strategies/write-notebook.tsx'
import {
  SejongAnswerLine,
  SejongDialogueItem,
  SejongExampleFrame,
  SejongIllustrationFrame,
  SejongIllustrationGallery,
  SejongItemNumber,
  SejongVocabChip,
  SejongWordBank,
} from './ui/content.tsx'
import { sejongPageLayout } from './strategies/page-layout-strategy.tsx'
import { SejongChapterHeader, SejongSectionHeading } from './ui/headings.tsx'
import { SejongExerciseMatch } from './ui/match.tsx'
import { SejongCueTable, SejongNoteCallout } from './ui/notes.tsx'
import { SejongPageFrame } from './ui/page-frame.tsx'
import { createSejongQuestionStrategy } from './strategies/question-strategy.tsx'
import { SejongSpeakingDrill } from './ui/speaking.tsx'
import { sejongTranslations } from './strategies/translations-strategy.ts'

export const sejongSeriesCoreKit: EbookCoreKit = {
  PageFrame: SejongPageFrame,
  ChapterHeader: SejongChapterHeader,
  SectionHeading: SejongSectionHeading,
  ExampleFrame: SejongExampleFrame,
  DialogueItem: SejongDialogueItem,
  VocabChip: SejongVocabChip,
  AnswerLine: SejongAnswerLine,
  ItemNumber: SejongItemNumber,
  NoteCallout: SejongNoteCallout,
  IllustrationFrame: SejongIllustrationFrame,
}

export const sejongSeriesOptionalCapabilities: EbookOptionalCapabilities = {
  SpeakingDrill: SejongSpeakingDrill,
  WordBank: SejongWordBank,
  IllustrationGallery: SejongIllustrationGallery,
  ExerciseMatch: SejongExerciseMatch,
  CueTable: SejongCueTable,
}

export function createSejongStrategies(): EbookStrategies {
  return {
    pageLayout: sejongPageLayout,
    chart: screenChartStrategy,
    question: createSejongQuestionStrategy(),
    exerciseBehavior: lockOnCheckBehavior,
    writeSurface: notebookWriteStrategy,
    audioTrigger: capsuleAudioStrategy,
    translations: sejongTranslations,
    itemPictures: { id: 'sejong-item-pictures', size: 'readable' },
  }
}

export const sejongSeriesKit: EbookTemplateKit = defineEbookKit({
  coreKit: sejongSeriesCoreKit,
  optionalCapabilities: sejongSeriesOptionalCapabilities,
  strategies: createSejongStrategies(),
})
