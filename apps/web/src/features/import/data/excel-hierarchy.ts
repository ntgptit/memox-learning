import { CardRepository, DeckRepository, type Deck } from '@/features/catalogue'
import { readWorkbookSheet, writeWorkbook } from '@/infrastructure/spreadsheet/workbook'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { ExcelHierarchyError, parseExcelHierarchyRows, serializeExcelHierarchy, type ExcelHierarchy } from '../domain/excel-hierarchy'
import { selectDeckCardTexts, selectDecksForHierarchy } from './statements'

export async function readHierarchyWorkbook(bytes: ArrayBuffer): Promise<string[][]> {
  if (!bytes.byteLength) throw new ExcelHierarchyError(0,'empty')
  const sheet = await readWorkbookSheet(bytes)
  if (sheet.sheetCount !== 1) throw new ExcelHierarchyError(0,'sheetCount')
  if (sheet.hasFormula) throw new ExcelHierarchyError(0,'formula')
  return sheet.rows.map(row => {
    const cells = [...row]
    while (cells.length > 2 && cells.at(-1) === '') cells.pop()
    while (cells.length < 2) cells.push('')
    return cells
  })
}

export async function writeHierarchyWorkbook(tree: ExcelHierarchy): Promise<ArrayBuffer> {
  return writeWorkbook(serializeExcelHierarchy(tree),'Sheet0')
}

export async function importExcelHierarchy(database: SqlDatabase, ownerId: string, tree: ExcelHierarchy, languages: {firstLanguageId:number;secondLanguageId:number}): Promise<{deck:Deck;created:number}> {
  serializeExcelHierarchy(tree)
  const start = Date.now()
  return database.writeTransaction(async transaction => {
    const ids: string[] = []; let root: Deck | undefined; let created = 0
    for (const [index, category] of tree.categories.entries()) {
      if (category.parent !== null && !ids[category.parent]) throw new ExcelHierarchyError(category.row,'missingParent')
      const decks = new DeckRepository(database,()=>new Date(start+category.row))
      const deck = await decks.createIn(transaction,ownerId,{...languages,firstName:category.firstName,secondName:category.secondName,parentId:category.parent===null ? null : ids[category.parent]!})
      ids[index] = deck.id
      if (category.parent === null) root = deck
    }
    for (const card of tree.cards) {
      const cards = new CardRepository(database,()=>new Date(start+card.row))
      created += await cards.createManyIn(transaction,ownerId,[{deckId:ids[card.category]!,first:card.first,second:card.second}])
    }
    if (!root) throw new ExcelHierarchyError(0,'missingRoot')
    return {deck:root,created}
  })
}

export async function loadExcelHierarchy(database: SqlDatabase, rootId: string): Promise<ExcelHierarchy> {
  return database.writeTransaction(async transaction => {
    const decks = await transaction.getAll<{id:string;parent_id:string|null;first_name:string;second_name:string;first_language_id:number;second_language_id:number}>(selectDecksForHierarchy.sql)
    const root = decks.find(d=>d.id===rootId)
    if (!root) throw new ExcelHierarchyError(0,'missingRoot')
    const tree: ExcelHierarchy = {categories:[],cards:[],skippedRows:[]}
    const visited = new Set<string>(); let row = 0
    const visit = async (deck:typeof root, parent:number|null) => {
      if (visited.has(deck.id)) throw new ExcelHierarchyError(0,'cycle')
      if (deck.first_language_id!==root.first_language_id || deck.second_language_id!==root.second_language_id) throw new ExcelHierarchyError(0,'mixedLanguages')
      visited.add(deck.id)
      const category = tree.categories.length
      tree.categories.push({firstName:deck.first_name,secondName:deck.second_name,parent,row:++row})
      const cards = await transaction.getAll<{first_text:string;second_text:string}>(selectDeckCardTexts.sql,[deck.id])
      for (const card of cards) tree.cards.push({category,row:++row,first:{text:card.first_text},second:{text:card.second_text}})
      for (const child of decks.filter(d=>d.parent_id===deck.id)) await visit(child,category)
    }
    await visit(root,null)
    parseExcelHierarchyRows(serializeExcelHierarchy(tree))
    return tree
  })
}
