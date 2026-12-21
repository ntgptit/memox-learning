import { writeTable, type TableWriter } from '@/shared/lib/table-format'

export interface ExportedSide {
  text: string
  transcription: string | null
  example: string | null
  note: string | null
}

export interface ExportedCard {
  first: ExportedSide
  second: ExportedSide
  boxPosition: number | null
}

export const EXPORT_COLUMNS = ['firstText', 'secondText', 'firstTranscription', 'firstExample', 'secondTranscription', 'secondExample', 'firstNote', 'secondNote', 'box'] as const
export type ExportColumn = (typeof EXPORT_COLUMNS)[number]

export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] = ['firstText', 'secondText', 'firstTranscription', 'firstExample', 'secondTranscription', 'secondExample']

const DECK_WRITER: TableWriter<ExportColumn, ExportedCard> = {
  columns: EXPORT_COLUMNS,
  cell: {
    firstText: (card) => card.first.text,
    secondText: (card) => card.second.text,
    firstTranscription: (card) => card.first.transcription ?? '',
    firstExample: (card) => card.first.example ?? '',
    secondTranscription: (card) => card.second.transcription ?? '',
    secondExample: (card) => card.second.example ?? '',
    firstNote: (card) => card.first.note ?? '',
    secondNote: (card) => card.second.note ?? '',
    box: (card) => (card.boxPosition === null ? '' : String(card.boxPosition)),
  },
}

export function deckExportRows(columns: readonly ExportColumn[], labels: Readonly<Record<ExportColumn, string>>, cards: readonly ExportedCard[]): string[][] {
  return writeTable(DECK_WRITER, columns, labels, cards)
}

export function csvFileName(deckName: string): string {
  const base = deckName.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
  return `${base === '' ? 'deck' : base}.csv`
}
