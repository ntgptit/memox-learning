import { toCsvText } from '@/infrastructure/spreadsheet/csv-write'

import { deckExportRows, type ExportColumn, type ExportedCard } from '../domain/csv-export'

export function buildDeckCsv(columns: readonly ExportColumn[], labels: Readonly<Record<ExportColumn, string>>, cards: readonly ExportedCard[]): string {
  return toCsvText(deckExportRows(columns, labels, cards))
}
