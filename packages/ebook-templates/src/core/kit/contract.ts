import type { BilingualParts } from '../explanation/lang-attrs.ts'
import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import type {
  EbookBlock,
  EbookBlockKind,
  EbookCueTableLayout,
  EbookBlockFrameStyle,
  EbookDiagramLabelStyle,
  EbookDiagramLabelTranslation,
  EbookLineBubble,
  EbookExampleBoxVariant,
  EbookPageSide,
} from '../schema/index.ts'
import type { BookTableColumn } from '../primitives/book-table-stack.ts'
import type { EbookStrategies } from '../strategies/contracts.ts'

export type EbookRenderMode = 'crafted' | 'reading' | 'sheet'

export interface EbookCustomBlockRenderProps {
  blockId: string
  customTypeId: string
  payloadVersion: number
  fallbackText: string
  data: Record<string, unknown>
  mode: EbookRenderMode
  host: EbookRuntimeHost
}

export type EbookCustomBlockRenderer = (props: EbookCustomBlockRenderProps) => ReactNode

export interface HangeulStrokeRow {
  glyph: string
  name?: string
  romanization?: string
  strokes?: readonly string[]
  practiceCount?: number
  audio?: ReactNode
}

/** Given only for a title or a badge that explains the lesson: the language it is drawn in. */
export interface EbookHeadingLangs {
  readonly titleLang?: string
  readonly badgeLang?: string
}

export interface EbookCoreKit {
  PageFrame: (props: {
    pageLabel: string
    side?: EbookPageSide
    pageKind: string
    runningText?: string
    pageIndex?: number
    pageCount?: number
    children: ReactNode
  }) => ReactNode
  ChapterHeader: (props: { title: string; subtitle?: string; translation?: string; badge?: string; appearance?: string; audioCue?: ReactNode } & EbookHeadingLangs) => ReactNode
  SectionHeading: (props: { title: string; subtitle?: string; translation?: string; badge?: string; level?: 1 | 2 | 3; appearance?: string; audioCue?: ReactNode } & EbookHeadingLangs) => ReactNode
  ExampleFrame: (props: { label?: string; variant?: EbookExampleBoxVariant; appearance?: string; children: ReactNode }) => ReactNode
  DialogueItem: (props: { speaker: string; children: ReactNode; translation?: string; translationLang?: string; appearance?: string }) => ReactNode
  VocabChip: (props: { term: string; termLang?: string; subtext?: string; media?: ReactNode; saved?: boolean; onSelect?: () => void }) => ReactNode
  AnswerLine: (props: { index?: number; before?: string; after?: string; input: ReactNode; status?: string }) => ReactNode
  ItemNumber: (props: { value: number | string; sourceLabel?: string }) => ReactNode
  NoteCallout: (props: {
    tone: 'info' | 'tip' | 'culture' | 'pronunciation' | 'warning'
    title?: string
    /** Printed name of the box. */
    label?: string
    /** Given only for a title that explains the lesson: the language it is drawn in. */
    titleLang?: string
    /** Given only when the kit draws translations of titles (strategies.translations). */
    titleTranslation?: string
    translationLang?: string
    body?: string
    translation?: string
    continuation?: boolean
    appearance?: string
    marker?: string
    level?: 1 | 2 | 3
    children: ReactNode
  }) => ReactNode
  IllustrationFrame: (props: { src: string | null; alt: string; caption?: string; assetId?: string }) => ReactNode
}

export interface EbookIllustrationGalleryItem {
  itemId: string
  src: string | null
  alt: string
  caption?: string
  /** `caption` before the two languages are joined. */
  captionParts?: BilingualParts
}

export interface DialogueBlockLineView {
  readonly lineId: string
  readonly speaker: string
  readonly text: string
  readonly translation?: string
  readonly groupStart?: boolean
  readonly bubble?: EbookLineBubble
  readonly audioCue?: ReactNode
}

export interface DialogueBlockSceneView {
  readonly key: string
  readonly assetId?: string
  readonly alt?: string
  readonly groupStart?: boolean
  readonly lines: readonly DialogueBlockLineView[]
}

export interface DialogueBlockCapabilityProps {
  readonly appearance?: string
  readonly title?: string
  readonly audioCue?: ReactNode
  readonly translationLang?: string
  readonly lines: readonly DialogueBlockLineView[]
  readonly scenes: readonly DialogueBlockSceneView[] | null
  readonly renderLine: (line: DialogueBlockLineView, idx: number, opts?: { readonly omitTranslation?: boolean }) => ReactNode
  readonly renderSceneMedia: (scene: DialogueBlockSceneView) => ReactNode
}

export interface ExampleBoxLineView {
  readonly lineId: string
  readonly text: string
  readonly speaker?: string
  readonly role?: string
  readonly groupStart?: boolean
  readonly column?: 1 | 2 | 3
  readonly explanationLang?: string
  readonly translation?: string
}

export interface ExampleBoxCapabilityProps {
  readonly appearance?: string
  readonly variant: EbookExampleBoxVariant
  readonly columns?: 2 | 3
  readonly frameStyle?: EbookBlockFrameStyle
  readonly mediaWidthPercent?: number
  readonly explicitLabel?: string
  readonly defaultLabel?: string
  readonly framedLines: readonly ExampleBoxLineView[]
  readonly hasCaptions: boolean
  readonly renderFramedBody: (opts?: {
    readonly prefixIndentByLineId?: ReadonlyMap<string, string>
    readonly splitClusters?: boolean
  }) => ReactNode
  readonly renderCaptions: () => ReactNode
}

export interface VocabGridEntryView {
  readonly vocabId: string
  readonly term: string
  readonly romanization?: string
  readonly pronunciation?: string
  readonly meaning?: string
  readonly media?: ReactNode
  readonly audioCue?: ReactNode
  readonly colSpan?: number
  readonly startsRow?: boolean
  readonly saved: boolean
  readonly onSelect: () => void
}

export interface VocabGridCapabilityProps {
  readonly blockId: string
  readonly kind: 'vocab-grid' | 'vocab-strip' | 'glossary-box'
  readonly appearance?: string
  readonly columns?: number
  readonly title?: string
  readonly titleLang?: string
  readonly titleTranslation?: string
  /** The translation of the title also while translations are off, for a book that prints both. */
  readonly titleMeaning?: string
  readonly translationLang?: string
  readonly entries: readonly VocabGridEntryView[]
}

export interface GrammarBoxExampleView {
  readonly lineId: string
  readonly speaker?: string
  readonly text: string
  readonly explanationLang?: string
  readonly translation?: string
  readonly audioCue?: ReactNode
  readonly groupStart?: boolean
}

export interface GrammarBoxCapabilityProps {
  readonly blockId: string
  readonly appearance?: string
  readonly title: string
  readonly titleLang?: string
  readonly titleTranslation?: string
  readonly pattern: string
  readonly explanation?: string
  readonly explanationLang?: string
  readonly explanationTranslation?: string
  readonly translationLang?: string
  /** The table the book prints between the explanation and the examples. */
  readonly table?: ReactNode
  /** Empty when the examples stand on the next page. */
  readonly examples: readonly GrammarBoxExampleView[]
}

export interface ReadingPassageParagraphView {
  readonly lineId: string
  readonly text: string
  readonly speaker?: string
  readonly marker?: string
  readonly pictureSrc?: string | null
  readonly pictureAlt?: string
  readonly explanationLang?: string
  readonly translation?: string
  readonly audioCue?: ReactNode
}

export interface ReadingPassageCapabilityProps {
  readonly blockId: string
  readonly appearance?: string
  readonly title?: string
  readonly titleLang?: string
  readonly titleTranslation?: string
  readonly translationLang?: string
  readonly audioCue?: ReactNode
  readonly columns?: 2 | 3
  readonly paragraphs: readonly ReadingPassageParagraphView[]
}

export interface LabeledDiagramHotspotView {
  readonly itemId: string
  readonly label: string
  readonly explanationLang?: string
  readonly translated?: string
  readonly marker?: string
  readonly x: number
  readonly y: number
  readonly meaning?: string
  readonly saved: boolean
  readonly onSelect: () => void
}

export interface LabeledDiagramCapabilityProps {
  readonly src: string | null
  readonly alt: string
  readonly caption?: string
  readonly appearance?: string
  readonly labelStyle?: EbookDiagramLabelStyle
  readonly labelTranslation?: EbookDiagramLabelTranslation
  readonly translationLang?: string
  readonly assetId: string
  readonly zoomable?: boolean
  readonly hotspots: readonly LabeledDiagramHotspotView[]
}

export interface MissingPictureProps {
  readonly place: 'group' | 'item' | 'item-large'
  readonly slotId: string
  /** Name for screen readers. */
  readonly name: string
  /** Description to draw in the box. */
  readonly description?: string
  readonly descriptionLang?: string
  readonly aspectRatio?: string
}

export interface EbookOptionalCapabilities {
  WritingGridCell?: (props: { glyph?: string; guide?: string; trace?: boolean }) => ReactNode
  HangeulStrokeTable?: (props: { caption?: string; rows: readonly HangeulStrokeRow[] }) => ReactNode
  WordBank?: (props: { words: readonly string[] }) => ReactNode
  CueTable?: (props: {
    caption?: string
    badge?: string
    footnote?: string
    /** Printed footnote and its translation, for layouts that stack them instead of joining them. */
    footnoteParts?: BilingualParts
    audioCue?: ReactNode
    layout?: EbookCueTableLayout
    appearance?: string
    headers: readonly string[]
    headerCells?: readonly { content: ReactNode; colSpan?: number; tone?: string }[]
    rows: readonly (readonly ReactNode[])[]
    /** Source text of every cell, for layouts that depend on how long the printed words are. */
    cellText?: readonly (readonly string[])[]
    columnGroups?: readonly { label: string; translated?: string; span: number }[]
    firstCellSpans?: readonly number[]
    secondCellSpans?: readonly number[]
    cellMeta?: readonly (readonly { rowSpan?: number; colSpan?: number; tone?: string }[])[]
    /** Translation of a whole row, one per row. */
    rowNotes?: readonly (string | undefined)[]
    columns?: readonly BookTableColumn[]
    headerHidden?: boolean
    rowHeader?: boolean
    headerColumns?: number
    /** Share of the width for every column, as printed. */
    columnWeights?: readonly number[]
    cellEmpty?: readonly (readonly boolean[])[]
    translationLang?: string
  }) => ReactNode
  MatchConnector?: (props: { children: ReactNode }) => ReactNode
  ExerciseMatch?: (props: {
    block: Extract<EbookBlock, { kind: 'exercise-match' }>
    mode: EbookRenderMode
    answersByItem: Readonly<Record<string, import('../schema/index.ts').EbookAnswerValue | undefined>>
    statusOf: (itemId: string) => import('../schema/index.ts').EbookItemGradeStatus | undefined
    lockedOf: (itemId: string) => boolean
    isAnswerRevealed: (itemId: string) => boolean
    onMatch: (itemId: string, optionId: string | null) => void
  }) => ReactNode
  IllustrationGallery?: (props: {
    items: readonly EbookIllustrationGalleryItem[]
    columns?: 2 | 3
    appearance?: string
    frameStyle?: EbookBlockFrameStyle
  }) => ReactNode
  /** A picture of an exercise that did not load. Without it a group keeps an empty box and an item keeps nothing. */
  MissingPicture?: (props: MissingPictureProps) => ReactNode
  LabeledDiagramOverlay?: (props: { src: string | null; alt: string; appearance?: string; assetId?: string; zoomable?: boolean; children: ReactNode }) => ReactNode
  LabeledDiagram?: (props: LabeledDiagramCapabilityProps) => ReactNode
  DialogueBlock?: (props: DialogueBlockCapabilityProps) => ReactNode
  ExampleBox?: (props: ExampleBoxCapabilityProps) => ReactNode
  VocabGrid?: (props: VocabGridCapabilityProps) => ReactNode
  GrammarBox?: (props: GrammarBoxCapabilityProps) => ReactNode
  ReadingPassage?: (props: ReadingPassageCapabilityProps) => ReactNode
  SpeakingDrill?: (props: {
    block: Extract<EbookBlock, { kind: 'speaking-drill' }>
    mode: EbookRenderMode
  }) => ReactNode
}

type OptionalWithoutDefaultKeys = 'MissingPicture' | 'SpeakingDrill' | 'ExerciseMatch' | 'LabeledDiagram' | 'DialogueBlock' | 'ExampleBox' | 'VocabGrid' | 'GrammarBox' | 'ReadingPassage'

export type ResolvedOptionalCapabilities = Required<Omit<EbookOptionalCapabilities, OptionalWithoutDefaultKeys>> &
  Pick<EbookOptionalCapabilities, OptionalWithoutDefaultKeys>

export interface EbookTemplateKit {
  readonly coreKit: EbookCoreKit
  readonly optionalCapabilities?: EbookOptionalCapabilities
  readonly strategies: EbookStrategies
}

export interface EbookVolumeManifest {
  templateKey: string
  templateVersion: number
  kitVersion: number
  supportedSchemaVersions: readonly number[]
  supportedBlockKinds: readonly EbookBlockKind[]
  modes: readonly EbookRenderMode[]
  sheetPageKinds?: readonly string[]
}

export interface EbookVolumeDefinition extends EbookVolumeManifest {
  kit: EbookTemplateKit
  customBlockRenderers?: Readonly<Record<string, EbookCustomBlockRenderer>>
}
