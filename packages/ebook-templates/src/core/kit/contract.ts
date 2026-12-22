import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import type {
  EbookBlock,
  EbookBlockKind,
  EbookCueTableLayout,
  EbookExampleBoxVariant,
  EbookPageSide,
} from '../schema/index.ts'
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
  ChapterHeader: (props: { title: string; subtitle?: string; translation?: string; badge?: string; appearance?: string; audioCue?: ReactNode }) => ReactNode
  SectionHeading: (props: { title: string; subtitle?: string; translation?: string; badge?: string; level?: 1 | 2 | 3; appearance?: string; audioCue?: ReactNode }) => ReactNode
  ExampleFrame: (props: { label?: string; variant?: EbookExampleBoxVariant; appearance?: string; children: ReactNode }) => ReactNode
  DialogueItem: (props: { speaker: string; children: ReactNode; translation?: string; translationLang?: string; appearance?: string }) => ReactNode
  VocabChip: (props: { term: string; subtext?: string; media?: ReactNode; saved?: boolean; onSelect?: () => void }) => ReactNode
  AnswerLine: (props: { index?: number; before?: string; after?: string; input: ReactNode; status?: string }) => ReactNode
  ItemNumber: (props: { value: number | string; sourceLabel?: string }) => ReactNode
  NoteCallout: (props: {
    tone: 'info' | 'tip' | 'culture' | 'pronunciation' | 'warning'
    title?: string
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
}

export interface EbookOptionalCapabilities {
  WritingGridCell?: (props: { glyph?: string; guide?: string; trace?: boolean }) => ReactNode
  HangeulStrokeTable?: (props: { caption?: string; rows: readonly HangeulStrokeRow[] }) => ReactNode
  WordBank?: (props: { words: readonly string[] }) => ReactNode
  CueTable?: (props: {
    caption?: string
    badge?: string
    footnote?: string
    audioCue?: ReactNode
    layout?: EbookCueTableLayout
    appearance?: string
    headers: readonly string[]
    headerCells?: readonly { content: ReactNode; colSpan?: number; tone?: string }[]
    rows: readonly (readonly ReactNode[])[]
    columnGroups?: readonly { label: string; translated?: string; span: number }[]
    firstCellSpans?: readonly number[]
    secondCellSpans?: readonly number[]
    cellMeta?: readonly (readonly { rowSpan?: number; colSpan?: number; tone?: string }[])[]
    headerHidden?: boolean
    rowHeader?: boolean
    headerColumns?: number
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
  }) => ReactNode
  LabeledDiagramOverlay?: (props: { src: string | null; alt: string; appearance?: string; assetId?: string; children: ReactNode }) => ReactNode
  SpeakingDrill?: (props: {
    block: Extract<EbookBlock, { kind: 'speaking-drill' }>
    mode: EbookRenderMode
  }) => ReactNode
}

export type ResolvedOptionalCapabilities = Required<Omit<EbookOptionalCapabilities, 'SpeakingDrill' | 'ExerciseMatch'>> &
  Pick<EbookOptionalCapabilities, 'SpeakingDrill' | 'ExerciseMatch'>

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
