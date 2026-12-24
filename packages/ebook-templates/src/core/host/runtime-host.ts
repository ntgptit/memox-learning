import type { ReactNode } from 'react'

import type { EbookAnswerValue, EbookAudioCue } from '../schema/index.ts'
import type { TranslationStrategy } from '../strategies/text-contracts.ts'

export interface EbookSessionContext {
  ebookId: string
  chapterId: string
  revisionId: string
}

export interface EbookAnswerState {
  value: EbookAnswerValue
  exerciseVersion: number
  checked?: boolean
  outdated?: boolean
}

export interface EbookVocabRef {
  vocabId: string
  term: string
  romanization?: string
  meaning?: string
  audioCue?: EbookAudioCue
}

export interface EbookAudioPlaybackState {
  activeCueId: string | null
  status: 'idle' | 'loading' | 'playing' | 'error' | 'offline'
}

export interface EbookBlockRef {
  blockId: string
  exerciseVersion: number
}

export interface EbookUiButtonProps {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  ariaDisabled?: boolean
  dataAction?: string
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'destructive' | 'quiet'
  size?: 'sm' | 'md'
  ariaLabel?: string
  ariaPressed?: boolean
  ariaExpanded?: boolean
  type?: 'button' | 'submit'
}

export interface EbookUiInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
  invalid?: boolean
}

export interface EbookUiControls {
  Button: (props: EbookUiButtonProps) => ReactNode
  Input: (props: EbookUiInputProps) => ReactNode
  Textarea: (props: EbookUiInputProps) => ReactNode
}

export const EBOOK_HOST_MESSAGE_KEYS = [
  'ebook.chapter.badgePrefix',
  'ebook.example.defaultLabel',
  'ebook.tip.badge',
  'ebook.audio.play',
  'ebook.audio.loading',
  'ebook.audio.playing',
  'ebook.audio.comingSoon',
  'ebook.drill.showSample',
  'ebook.drill.hideSample',
  'ebook.drill.label',
  'ebook.custom.fallbackTitle',
  'ebook.exercise.check',
  'ebook.exercise.reset',
  'ebook.exercise.resetConfirmPrompt',
  'ebook.exercise.resetConfirmAction',
  'ebook.exercise.resetCancelAction',
  'ebook.exercise.outdated',
  'ebook.exercise.score',
  'ebook.exercise.unavailableMedia',
  'ebook.exercise.givenLabel',
  'ebook.exercise.showTranslation',
  'ebook.exercise.hideTranslation',
  'ebook.exercise.showAnswers',
  'ebook.exercise.answersRevealed',
  'ebook.exercise.answerPrefix',
  'ebook.exercise.spacingNote',
  'ebook.exercise.correctOptionMark',
  'ebook.exercise.statusSummary',
  'ebook.exercise.statusIncorrectList',
  'ebook.match.pairedAnnouncement',
  'ebook.match.unpairedAnnouncement',
  'ebook.match.promptSelectRight',
  'ebook.match.promptSelectLeft',
  'ebook.table.scrollHint',
  'ebook.grade.correct',
  'ebook.grade.incorrect',
  'ebook.grade.draft',
  'ebook.grade.unavailable_media',
  'ebook.hangeul.colGlyph',
  'ebook.hangeul.colSound',
  'ebook.hangeul.colStrokes',
  'ebook.hangeul.colPractice',
  'ebook.exercise.tableLabel',
  'ebook.exercise.translationSourceMissing',
  'ebook.write.replay',
  'ebook.write.cueChips',
  'ebook.write.countMax',
  'ebook.write.countMin',
  'ebook.write.countRange',
  'ebook.write.lengthUnder',
  'ebook.write.lengthWithin',
  'ebook.write.lengthOver',
  'ebook.chart.label',
  'ebook.chart.category',
  'ebook.chart.unit',
  'ebook.table.label',
  'ebook.block.unsupportedTitle',
  'ebook.block.unsupportedBody',
  'ebook.block.brokenTitle',
  'ebook.block.brokenBody',
  'ebook.studyGuide.hide',
  'ebook.studyGuide.show',
  'ebook.studyGuide.hiddenHint',
  'ebook.studyGuide.afterCheckHint',
  'ebook.studyGuide.afterCheckItemHint',
  'ebook.studyGuide.afterCheckProgressHint',
] as const

export type EbookHostMessageKey = (typeof EBOOK_HOST_MESSAGE_KEYS)[number]

export const DEFAULT_EBOOK_I18N: Readonly<Record<EbookHostMessageKey, string>> = {
  'ebook.chapter.badgePrefix': 'UNIT',
  'ebook.example.defaultLabel': 'Example',
  'ebook.tip.badge': 'TIPS',
  'ebook.audio.play': 'Listen',
  'ebook.audio.loading': 'Loading',
  'ebook.audio.playing': 'Stop',
  'ebook.audio.comingSoon': 'Audio for this track is coming soon.',
  'ebook.drill.showSample': 'Show sample',
  'ebook.drill.hideSample': 'Hide sample',
  'ebook.drill.label': 'Speaking drill',
  'ebook.custom.fallbackTitle': 'Supplemental Note',
  'ebook.exercise.check': 'Check',
  'ebook.exercise.reset': 'Reset',
  'ebook.exercise.resetConfirmPrompt': 'Clear {count} answers?',
  'ebook.exercise.resetConfirmAction': 'Clear',
  'ebook.exercise.resetCancelAction': 'Cancel',
  'ebook.exercise.outdated': 'Exercise updated to a new version',
  'ebook.exercise.score': '{correct}/{total} correct',
  'ebook.exercise.unavailableMedia': '{count} items pending media',
  'ebook.exercise.givenLabel': 'Example',
  'ebook.exercise.showTranslation': 'Show translation',
  'ebook.exercise.hideTranslation': 'Hide translation',
  'ebook.exercise.showAnswers': 'Show answers',
  'ebook.exercise.answersRevealed': 'Answers shown for {count} item(s).',
  'ebook.exercise.answerPrefix': 'Answer',
  'ebook.exercise.spacingNote': 'Book spacing',
  'ebook.exercise.correctOptionMark': 'Correct answer',
  'ebook.exercise.statusSummary': '{correct}/{total} correct.',
  'ebook.exercise.statusIncorrectList': 'Incorrect: {items}.',
  'ebook.match.pairedAnnouncement': 'Paired {left} with {right}.',
  'ebook.match.unpairedAnnouncement': 'Unpaired {left}.',
  'ebook.match.promptSelectRight': 'Selected {left}. Choose a match on the right.',
  'ebook.match.promptSelectLeft': 'Selected {right}. Choose a match on the left.',
  'ebook.table.scrollHint': 'Scroll horizontally to see more columns',
  'ebook.grade.correct': 'Correct',
  'ebook.grade.incorrect': 'Incorrect',
  'ebook.grade.draft': 'Draft',
  'ebook.grade.unavailable_media': 'Media unavailable',
  'ebook.hangeul.colGlyph': 'Glyph',
  'ebook.hangeul.colSound': 'Sound',
  'ebook.hangeul.colStrokes': 'Strokes',
  'ebook.hangeul.colPractice': 'Practice',
  'ebook.exercise.tableLabel': 'Exercise table',
  'ebook.exercise.translationSourceMissing': 'The passage to translate is not available yet.',
  'ebook.write.replay': 'Listen again',
  'ebook.write.cueChips': 'Use',
  'ebook.write.countMax': '{count} / {max}',
  'ebook.write.countMin': '{count} / min {min}',
  'ebook.write.countRange': '{count} / {max} (min {min})',
  'ebook.write.lengthUnder': 'Fewer than {min} characters',
  'ebook.write.lengthWithin': 'Length is within the limit',
  'ebook.write.lengthOver': 'More than {max} characters',
  'ebook.chart.label': 'Chart',
  'ebook.chart.category': 'Category',
  'ebook.chart.unit': 'Unit: {unit}',
  'ebook.table.label': 'Table',
  'ebook.block.unsupportedTitle': 'Update needed',
  'ebook.block.unsupportedBody': 'This part needs a newer version of the app. Update the app to see it.',
  'ebook.block.brokenTitle': 'This part has an error',
  'ebook.block.brokenBody': 'This part of the chapter has an error and has been reported for fixing. You can still read the rest.',
  'ebook.studyGuide.hide': 'Hide guide to self-test',
  'ebook.studyGuide.show': 'Show study guide',
  'ebook.studyGuide.hiddenHint': 'Show the study guide to compare explanations.',
  'ebook.studyGuide.afterCheckHint': 'Complete the exercise and select Check to view the explanation.',
  'ebook.studyGuide.afterCheckItemHint': 'Complete question {item} and select Check to view the explanation.',
  'ebook.studyGuide.afterCheckProgressHint': 'Checked {checked}/{total} — complete the remaining {remaining} and select Check to view all explanations.',
}

export function formatDefaultEbookMessage(
  key: EbookHostMessageKey,
  values?: Record<string, string | number>,
): string {
  const template = DEFAULT_EBOOK_I18N[key]
  if (!values) return template
  return template.replace(/\{(\w+)\}/g, (_, token: string) =>
    token in values ? String(values[token]) : `{${token}}`,
  )
}

export interface EbookMediaMeta {
  width?: number
  height?: number
  alt?: string
}

export interface EbookRuntimeHost {
  /** Set by the renderer from the kit; an application leaves it out. */
  translationPolicy?: TranslationStrategy
  /** Set by the renderer: the language each explanation is drawn in, by translation key. An application leaves it out. */
  explanationLanguages?: ReadonlyMap<string, string>
  sessionContext: EbookSessionContext
  t: (key: string, values?: Record<string, string | number>) => string
  controls: EbookUiControls
  resolveMediaUrl: (assetId: string) => string | null
  resolveMediaMeta?: (assetId: string) => EbookMediaMeta | undefined
  resolveAudioTrackUrl?: (trackKey: string) => string | null
  answers: Readonly<Record<string, EbookAnswerState | undefined>>
  onAnswerChange: (ref: { blockId: string; itemId: string; exerciseVersion: number }, value: EbookAnswerValue) => void
  onCheckBlock: (ref: EbookBlockRef) => void
  onRequestResetBlock: (ref: EbookBlockRef) => void
  onResetBlockImmediate?: (ref: EbookBlockRef) => void
  savedVocabKeys: ReadonlySet<string>
  onOpenVocab: (entry: EbookVocabRef) => void
  onPlayAudio: (cue: EbookAudioCue) => void
  onAudioPending?: (cue: EbookAudioCue) => void
  audioState: EbookAudioPlaybackState
  showTranslation: boolean
  sourceLang?: string
  translationLang?: string
  uiLang?: string
  translations: Readonly<Record<string, string | undefined>>
  sourceTranslations?: Readonly<Record<string, Readonly<Record<string, string | undefined>> | undefined>>
}
