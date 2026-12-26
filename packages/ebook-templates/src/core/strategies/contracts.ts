import type { ReactNode, RefObject } from 'react'

import type { BilingualParts } from '../explanation/lang-attrs.ts'
import type { EbookAudioCue, EbookBlock, EbookItemGradeStatus, EbookPageModel, ExerciseItemGroup, ExercisePromptPlacement } from '../schema/index.ts'
import type { ExerciseBehaviorStrategy, ExerciseQuestionGroupRef } from './behavior-contracts.ts'
import type { InlineChoiceMarkProps, TextPresentationStrategy, TranslationStrategy } from './text-contracts.ts'

export type { ExerciseBehaviorStrategy, ExerciseQuestionGroupRef, InlineChoiceMarkProps, TextPresentationStrategy, TranslationStrategy }

export type ChartPayload = Extract<EbookBlock, { kind: 'chart' }>['payload']

export type WriteSurfaceKind = NonNullable<Extract<EbookBlock, { kind: 'exercise-write' }>['payload']['surface']>

export interface ChartSvgA11yProps {
  role: 'img'
  'aria-labelledby'?: string
  'aria-label'?: string
  'aria-describedby': string
}

export interface PageLayoutProps {
  page: EbookPageModel
  blocks: readonly EbookBlock[]
  renderBlock: (block: EbookBlock) => ReactNode
}

export interface PageLayoutStrategy {
  readonly id: string
  readonly Render: (props: PageLayoutProps) => ReactNode
}

export interface ChartPreparedData {
  blockId: string
  payload: ChartPayload
  compact: boolean
  title: { source?: string; translated?: string }
  note: { source?: string; translated?: string }
  captionBadge?: { source?: string; translated?: string }
  chartName: string
  svgProps: ChartSvgA11yProps
  categoryTranslations: ReadonlyArray<{ category: { categoryId: string; label: string }; translated?: string }>
  seriesLabels: ReadonlyArray<{ seriesId: string; label: string; translated?: string }>
  unitSuffix: string
  unitLabel?: string
  fitWidth?: number
  frameRef: RefObject<HTMLDivElement | null>
}

export interface ChartRenderProps {
  data: ChartPreparedData
  titleId: string
  renderDataTable: (showVisible: boolean) => ReactNode
}

export interface ChartRenderStrategy {
  readonly id: string
  readonly style: 'screen' | 'print'
  readonly Render: (props: ChartRenderProps) => ReactNode
}

export interface QuestionBlockPromptProps extends BilingualParts {
  audioCue?: ReactNode
  replayControl?: ReactNode
  outdatedLabel?: string
  continued?: boolean
  headerControl?: ReactNode
}

export interface QuestionItemFrameProps {
  itemId: string
  sourceLabel?: string
  continuedFrom?: string
  number: ReactNode
  prompt?: ReactNode
  media?: ReactNode
  audioCue?: ReactNode
  gradeBadge?: ReactNode
  cueChips?: ReactNode
  translationSource?: ReactNode
  hint?: ReactNode
  materials?: ReactNode
  sourceCitation?: string
  children: ReactNode
}

export interface ChoiceOptionRenderProps {
  itemId?: string
  optionId: string
  optionIndex?: number
  label: ReactNode
  rawLabel?: string
  selected: boolean
  disabled: boolean
  isCorrectRevealed?: boolean
  /** What the mark on the right option says; set once the answer is shown. */
  correctMark?: string
  isWrongSelected?: boolean
  compact?: boolean
  choiceLayout?: 'stack' | 'row'
  ariaLabel?: string
  onSelect: () => void
}

export interface VisualOptionCardRenderProps {
  itemId?: string
  optionId: string
  badge: string
  caption?: string
  kind: 'image' | 'chart'
  media: ReactNode
  chartId?: string
  selected: boolean
  disabled: boolean
  isCorrectRevealed?: boolean
  /** What the mark on the right option says; set once the answer is shown. */
  correctMark?: string
  isWrongSelected?: boolean
  ariaLabel: string
  onSelect: () => void
}

export interface FillMaterialEntry {
  readonly id: string
  readonly kind: EbookBlock['kind'] | undefined
}

export interface FillBodyRowEntry {
  readonly itemId: string
  readonly kind: 'context' | 'given' | 'question'
  /** `passage`: one running text with blanks; `lines`: turns or lines of their own. */
  readonly text?: 'passage' | 'lines'
  readonly sourceLabel?: string
  readonly node: ReactNode
}

export interface FillBodyRenderProps {
  readonly appearance?: string
  readonly layout: 'sentences' | 'dialogue'
  readonly columns?: 2 | 3
  readonly promptPlacement?: ExercisePromptPlacement
  readonly surface?: string
  readonly mediaSize?: string
  readonly hasGroups: boolean
  readonly wordBank: ReactNode
  readonly materials: readonly FillMaterialEntry[]
  readonly renderMaterials: (ids: readonly string[]) => ReactNode
  readonly rowEntries: readonly FillBodyRowEntry[]
  readonly rows: ReactNode
}

export interface FillInlineFlowOptions {
  readonly lineBlanks?: 'block' | 'inline'
  readonly flow?: 'lines' | 'prose'
  readonly mediaPlacement?: 'inline' | 'external'
}

export interface FillItemRenderProps {
  readonly appearance?: string
  readonly promptPlacement?: ExercisePromptPlacement
  readonly mediaPlacement?: 'above'
  readonly index: number
  readonly itemId: string
  readonly isContext: boolean
  readonly isAllGiven: boolean
  readonly hasNumberedItems: boolean
  readonly hasSegmentsOrLines: boolean
  readonly hasLines: boolean
  readonly lineCount: number
  /** Lines before the first line with a blank; 0 when the first line has one or no line has. */
  readonly leadLineCount: number
  readonly sourceLabel?: string
  readonly hideNumber: boolean
  readonly number: ReactNode
  readonly prompt: ReactNode
  readonly promptParts: BilingualParts
  readonly hintHead: ReactNode
  readonly itemMedia: ReactNode
  readonly itemHint: ReactNode
  readonly media: ReactNode
  readonly audioCue: ReactNode
  readonly openSamples: ReactNode
  readonly renderContextLines: () => ReadonlyArray<{ readonly lineId: string; readonly content: ReactNode; readonly translated?: string }>
  readonly renderInlineFlowBody: (opts?: FillInlineFlowOptions) => ReactNode
  readonly renderInlineFlowLineRange: (start: number, end?: number, opts?: FillInlineFlowOptions) => ReactNode
  readonly renderStandardBody: () => ReactNode
  readonly renderSingleBlank: (opts?: { readonly useEmUnits?: boolean }) => ReactNode
}

export interface QuestionItemGroupEntry extends Readonly<Pick<ExerciseItemGroup, 'groupId' | 'numberHidden' | 'mediaPlacement' | 'mediaWidthPercent'>> {
  readonly index: number
  readonly alt?: string
  readonly materials?: ReactNode
  readonly renderStimulus: (opts?: { readonly framed?: boolean }) => ReactNode
  readonly items: readonly ReactNode[]
}

export interface QuestionItemGroupsProps {
  readonly blockId: string
  readonly appearance?: string
  readonly mediaSize?: string
  readonly groups: readonly QuestionItemGroupEntry[]
}

export interface QuestionPresentationStrategy {
  readonly id: string
  /** `header: 'none'`: the exercise prints no prompt, so no BlockPrompt is drawn and the scope places its own controls. */
  readonly ExerciseScope?: (props: { blockId: string; blockKind: string; hasTranslations?: boolean; header: 'prompt' | 'none'; children: ReactNode }) => ReactNode
  readonly BlockPrompt: (props: QuestionBlockPromptProps) => ReactNode
  readonly ItemFrame: (props: QuestionItemFrameProps) => ReactNode
  readonly ItemGroups?: (props: QuestionItemGroupsProps) => ReactNode
  readonly FillBody?: (props: FillBodyRenderProps) => ReactNode
  readonly FillItem?: (props: FillItemRenderProps) => ReactNode
  /** Drawn inside a choice of a sentence after checking; nothing when absent. */
  readonly InlineChoiceMark?: (props: InlineChoiceMarkProps) => ReactNode
  readonly ChoiceList: (props: {
    groupProps: Record<string, unknown>
    choiceLayout?: 'stack' | 'row'
    optionCount?: number
    allShort?: boolean
    optionLabels?: readonly string[]
    children: ReactNode
  }) => ReactNode
  readonly ChoiceOption: (props: ChoiceOptionRenderProps) => ReactNode
  readonly VisualOptionGrid: (props: { groupProps: Record<string, unknown>; optionCount: number; children: ReactNode }) => ReactNode
  readonly VisualOptionCard: (props: VisualOptionCardRenderProps) => ReactNode
}

export interface WriteSurfaceRenderProps {
  itemId?: string
  value: string
  onChange: (nextValue: string) => void
  surface: WriteSurfaceKind
  /** Lines the book prints for the answer. */
  lines?: number
  mode: 'crafted' | 'reading' | 'sheet'
  status?: EbookItemGradeStatus
  disabled?: boolean
  ariaLabel: string
  describedBy?: string
  lang?: string
  minChars?: number
  maxChars?: number
  sampleAnswer?: string
  displayModelInGrid?: boolean
  exampleGridLabel?: string
  exampleGridText?: string
}

export interface WriteSurfaceStrategy {
  readonly id: string
  readonly countChars: (text: string) => number
  readonly Container: (props: { surface: WriteSurfaceKind; mode: 'crafted' | 'reading' | 'sheet'; children: ReactNode }) => ReactNode
  readonly Input: (props: WriteSurfaceRenderProps) => ReactNode
}

export interface AudioTriggerRenderProps {
  cue: EbookAudioCue
  status: 'idle' | 'loading' | 'playing'
  stateLabel: string
  ariaLabel: string
  compactIconOnly: boolean
  showTranscriptFallback: boolean
  onTrigger: () => void
}

export interface AudioTriggerStrategy {
  readonly id: string
  readonly Render: (props: AudioTriggerRenderProps) => ReactNode
}

/** How a table wider than a phone is held while it scrolls. It belongs to the book, so it also applies in reading mode. Its example sentences stay readable there. */
export interface WideTableStrategy {
  readonly id: string
  /** The first column stays in place and a shadow marks the side with more columns. */
  readonly scroll: 'hold-first-column'
}

/**
 * Pictures of exercise items that hold what the learner has to read. It belongs to the book, so it also applies in reading mode.
 * A kit without it keeps them as pictograms on the line of the text.
 */
export interface ItemPictureStrategy {
  readonly id: string
  readonly size: 'readable'
}

export interface EbookStrategies {
  readonly pageLayout: PageLayoutStrategy
  readonly chart: ChartRenderStrategy
  readonly question: QuestionPresentationStrategy
  readonly exerciseBehavior: ExerciseBehaviorStrategy
  readonly writeSurface: WriteSurfaceStrategy
  readonly audioTrigger: AudioTriggerStrategy
  readonly text?: TextPresentationStrategy
  readonly translations?: TranslationStrategy
  readonly wideTables?: WideTableStrategy
  readonly itemPictures?: ItemPictureStrategy
}
