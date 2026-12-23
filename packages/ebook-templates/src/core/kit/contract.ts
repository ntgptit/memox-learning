import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import type {
  EbookBlockKind,
  EbookCueTableLayout,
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
  ChapterHeader: (props: { title: string; subtitle?: string; translation?: string; badge?: string }) => ReactNode
  SectionHeading: (props: { title: string; subtitle?: string; translation?: string; badge?: string; level?: 1 | 2 | 3 }) => ReactNode
  ExampleFrame: (props: { label?: string; variant?: EbookExampleBoxVariant; children: ReactNode }) => ReactNode
  DialogueItem: (props: { speaker: string; children: ReactNode; translation?: string }) => ReactNode
  VocabChip: (props: { term: string; subtext?: string; media?: ReactNode; saved?: boolean; onSelect?: () => void }) => ReactNode
  AnswerLine: (props: { index?: number; before?: string; after?: string; input: ReactNode; status?: string }) => ReactNode
  ItemNumber: (props: { value: number | string }) => ReactNode
  NoteCallout: (props: { tone: 'info' | 'tip' | 'culture' | 'pronunciation' | 'warning'; title?: string; body?: string; translation?: string; continuation?: boolean; children: ReactNode }) => ReactNode
  IllustrationFrame: (props: { src: string | null; alt: string; caption?: string }) => ReactNode
}

export interface EbookOptionalCapabilities {
  WritingGridCell?: (props: { glyph?: string; guide?: string; trace?: boolean }) => ReactNode
  HangeulStrokeTable?: (props: { caption?: string; rows: readonly HangeulStrokeRow[] }) => ReactNode
  WordBank?: (props: { words: readonly string[] }) => ReactNode
  CueTable?: (props: {
    caption?: string
    badge?: string
    footnote?: string
    layout?: EbookCueTableLayout
    headers: readonly string[]
    rows: readonly (readonly ReactNode[])[]
    columnGroups?: readonly { label: string; span: number }[]
    firstCellSpans?: readonly number[]
    secondCellSpans?: readonly number[]
    rowNotes?: readonly (string | undefined)[]
    columns?: readonly BookTableColumn[]
    headerHidden?: boolean
  }) => ReactNode
  MatchConnector?: (props: { children: ReactNode }) => ReactNode
  LabeledDiagramOverlay?: (props: { src: string | null; alt: string; children: ReactNode }) => ReactNode
}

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
