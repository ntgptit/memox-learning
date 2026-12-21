import { ExcelHierarchyError, parseExcelHierarchyRows } from '@/features/import'

import { MAX_IMPORT_CARDS, type ImportCard } from './curated-import'

export interface PlannedDeck {
  firstName: string
  secondName: string
  parent: number | null
  depth: number
  cards: ImportCard[]
}

export type TreeImportError =
  | 'empty'
  | 'tooManyRows'
  | 'extraColumns'
  | 'outerWhitespace'
  | 'conflictingMarkers'
  | 'invalidName'
  | 'multipleRoots'
  | 'missingParent'
  | 'mixed'
  | 'tooLong'
  | 'unknown'

export type TreePlan =
  | { ok: true; decks: PlannedDeck[]; cardTotal: number; skippedRows: number }
  | { ok: false; error: TreeImportError; row: number }

const KNOWN: readonly TreeImportError[] = ['empty', 'tooManyRows', 'extraColumns', 'outerWhitespace', 'conflictingMarkers', 'invalidName', 'multipleRoots', 'missingParent']
const TEXT_MAX = 500

const card = (first: string, second: string): ImportCard => ({
  firstText: first,
  firstTranscription: '',
  firstExample: '',
  firstNote: '',
  secondText: second,
  secondTranscription: '',
  secondExample: '',
  secondNote: '',
})

export function deckNameOfFile(fileName: string): string {
  const name = fileName.replace(/\.[^.]+$/, '').trim()
  return name === '' ? fileName : name
}

export function planCuratedTree(rows: readonly (readonly string[])[], fileName: string): TreePlan {
  let tree
  try {
    tree = parseExcelHierarchyRows(rows, { firstName: deckNameOfFile(fileName), secondName: '' })
  } catch (error) {
    if (error instanceof ExcelHierarchyError) {
      const reason = KNOWN.find((known) => known === error.reason) ?? 'unknown'
      return { ok: false, error: reason, row: error.row }
    }
    throw error
  }
  const depthOf: number[] = []
  const decks: PlannedDeck[] = tree.categories.map((category, index) => {
    const depth = category.parent === null ? 0 : (depthOf[category.parent] ?? 0) + 1
    depthOf[index] = depth
    return { firstName: category.firstName, secondName: category.secondName, parent: category.parent, depth, cards: [] }
  })
  for (const row of tree.cards) {
    if (row.first.text.length > TEXT_MAX || row.second.text.length > TEXT_MAX) return { ok: false, error: 'tooLong', row: row.row }
    decks[row.category]?.cards.push(card(row.first.text, row.second.text))
  }
  for (const [index, category] of tree.categories.entries()) {
    if (category.firstName.length > TEXT_MAX || category.secondName.length > TEXT_MAX) return { ok: false, error: 'tooLong', row: category.row }
    const holdsCards = (decks[index]?.cards.length ?? 0) > 0
    const holdsDecks = tree.categories.some((other) => other.parent === index)
    if (holdsCards && holdsDecks) return { ok: false, error: 'mixed', row: category.row }
  }
  const cardTotal = tree.cards.length
  if (cardTotal > MAX_IMPORT_CARDS) return { ok: false, error: 'tooManyRows', row: 0 }
  return { ok: true, decks, cardTotal, skippedRows: tree.skippedRows.length }
}
