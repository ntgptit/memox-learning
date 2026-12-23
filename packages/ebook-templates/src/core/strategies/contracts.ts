import type { ReactNode, RefObject } from 'react'

import type { EbookAudioCue, EbookBlock, EbookExerciseBlock, EbookItemGradeStatus, EbookPageModel, ExerciseItemGroup, ExercisePromptPlacement } from '../schema/index.ts'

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

export interface QuestionBlockPromptProps {
  source?: string
  translated?: string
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
  readonly sourceLabel?: string
  readonly hideNumber: boolean
  readonly number: ReactNode
  readonly prompt: ReactNode
  readonly promptParts: { readonly source?: string; readonly translated?: string }
  readonly hintHead: ReactNode
  readonly itemMedia: ReactNode
  readonly itemHint: ReactNode
  readonly media: ReactNode
  readonly audioCue: ReactNode
  readonly openSamples: ReactNode
  readonly renderContextLines: () => ReadonlyArray<{ readonly lineId: string; readonly content: ReactNode }>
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
  readonly ExerciseScope?: (props: { blockId: string; blockKind: string; hasTranslations?: boolean; children: ReactNode }) => ReactNode
  readonly BlockPrompt: (props: QuestionBlockPromptProps) => ReactNode
  readonly ItemFrame: (props: QuestionItemFrameProps) => ReactNode
  readonly ItemGroups?: (props: QuestionItemGroupsProps) => ReactNode
  readonly FillBody?: (props: FillBodyRenderProps) => ReactNode
  readonly FillItem?: (props: FillItemRenderProps) => ReactNode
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

export interface ExerciseQuestionGroupRef {
  readonly label: string
  readonly targetIds: readonly string[]
}

export interface ExerciseBehaviorStrategy {
  readonly id: string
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

export interface EbookStrategies {
  readonly pageLayout: PageLayoutStrategy
  readonly chart: ChartRenderStrategy
  readonly question: QuestionPresentationStrategy
  readonly exerciseBehavior: ExerciseBehaviorStrategy
  readonly writeSurface: WriteSurfaceStrategy
  readonly audioTrigger: AudioTriggerStrategy
}
