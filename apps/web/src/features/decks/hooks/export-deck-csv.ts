import type { CardWithSides } from '@/features/catalogue'
import { buildDeckCsv, csvFileName, type ExportColumn, type ExportedCard } from '@/features/import'
import type { useT } from '@/shared/hooks/use-t'
import { downloadFile } from '@/shared/lib/download-file'

export interface ExportDeckCsvOptions {
  deckName: string
  languageNames: { first: string; second: string }
  cards: readonly CardWithSides[]
  columns: readonly ExportColumn[]
}

export function exportColumnLabel(column: ExportColumn, languageNames: { first: string; second: string }, t: ReturnType<typeof useT>): string {
  if (column === 'box') return t('export.col.box')
  const side = column.startsWith('first') ? 'first' : 'second'
  const field = column.slice(side.length).toLowerCase() as 'text' | 'transcription' | 'example' | 'note'
  return `${languageNames[side]} · ${t(`export.col.${field}`)}`
}

export function exportDeckCsv({ deckName, languageNames, cards, columns }: ExportDeckCsvOptions, t: ReturnType<typeof useT>, onDone: (count: number) => void): void {
  const labels = Object.fromEntries((['firstText', 'secondText', 'firstTranscription', 'firstExample', 'secondTranscription', 'secondExample', 'firstNote', 'secondNote', 'box'] as const).map((column) => [column, exportColumnLabel(column, languageNames, t)])) as Record<ExportColumn, string>
  const rows: ExportedCard[] = cards.map((card) => ({ first: card.first, second: card.second, boxPosition: card.boxPosition }))
  downloadFile(buildDeckCsv(columns, labels, rows), csvFileName(deckName), 'text/csv;charset=utf-8')
  onDone(cards.length)
}
