import type { ImportedCard } from './csv-import-plan'
import { MAX_IMPORT_ROWS } from './csv-import-plan'

export interface ExcelCategory { firstName: string; secondName: string; parent: number | null; row: number }
export interface ExcelCard extends ImportedCard { category: number; row: number }
export interface ExcelHierarchy { categories: ExcelCategory[]; cards: ExcelCard[]; skippedRows: number[] }
export class ExcelHierarchyError extends Error {
  readonly row: number
  readonly reason: string
  constructor(row: number, reason: string) { super(`Row ${row}: ${reason}`); this.name = 'ExcelHierarchyError'; this.row = row; this.reason = reason }
}
const marker = (text: string): string => /^(#|\*+)/.exec(text.trim())?.[0] ?? ''
const unescape = (text: string): string => text[0] === '\\' && '#*\\'.includes(text[1] ?? '\u0000') ? text.slice(1) : text
const escape = (text: string): string => /^[*#\\]/.test(text) ? `\\${text}` : text

export function parseExcelHierarchyRows(rows: readonly (readonly string[])[], implicitRoot?: {firstName:string; secondName:string}): ExcelHierarchy {
  if (!rows.length || rows.length > MAX_IMPORT_ROWS) throw new ExcelHierarchyError(0, rows.length ? 'tooManyRows' : 'empty')
  const tree: ExcelHierarchy = { categories: [], cards: [], skippedRows: [] }
  const stack: number[] = []
  const addRoot = (firstName: string, secondName: string, row: number) => {
    if (row === 0 && rows.length + 1 > MAX_IMPORT_ROWS) throw new ExcelHierarchyError(0,'tooManyRows')
    tree.categories.push({firstName,secondName,parent:null,row}); stack.push(0)
  }
  for (const [index, cells] of rows.entries()) {
    const row = index + 1
    const a = cells[0] ?? ''; const b = cells[1] ?? ''
    if (cells.slice(2).some(c => c !== '')) throw new ExcelHierarchyError(row,'extraColumns')
    if (!a.trim() && !b.trim()) { tree.skippedRows.push(row); continue }
    if (a !== a.trim() || b !== b.trim()) throw new ExcelHierarchyError(row,'outerWhitespace')
    const ma = marker(a); const mb = marker(b)
    const m = ma || mb
    if (m) {
      if ((a && ma !== m) || (b && mb !== m)) throw new ExcelHierarchyError(row,'conflictingMarkers')
      const firstName = unescape(a.slice(ma.length)); const secondName = unescape(b.slice(mb.length))
      if ((!firstName && !secondName) || firstName !== firstName.trim() || secondName !== secondName.trim()) throw new ExcelHierarchyError(row,'invalidName')
      if (m === '#') {
        if (tree.categories.length) throw new ExcelHierarchyError(row,'multipleRoots')
        addRoot(firstName,secondName,row)
      } else {
        if (!stack.length) {
          if (!implicitRoot) throw new ExcelHierarchyError(row,'missingRoot')
          addRoot(implicitRoot.firstName,implicitRoot.secondName,0)
        }
        const depth = m.length
        if (depth > stack.length) throw new ExcelHierarchyError(row,'missingParent')
        stack.length = depth
        tree.categories.push({firstName,secondName,parent:stack[depth-1]!,row})
        stack.push(tree.categories.length-1)
      }
    } else {
      if (!stack.length) {
        if (!implicitRoot) throw new ExcelHierarchyError(row,'missingRoot')
        addRoot(implicitRoot.firstName,implicitRoot.secondName,0)
      }
      if (!a || !b) { tree.skippedRows.push(row); continue }
      tree.cards.push({category:stack[stack.length-1]!,row,first:{text:unescape(a)},second:{text:unescape(b)}})
    }
  }
  if (!tree.categories.length) throw new ExcelHierarchyError(0,'empty')
  return tree
}

export function serializeExcelHierarchy(tree: ExcelHierarchy): string[][] {
  const rows: string[][] = []
  const seen = new Set<number>()
  const roots = tree.categories.map((c,i)=>({c,i})).filter(({c})=>c.parent===null)
  if (roots.length !== 1) throw new ExcelHierarchyError(0,'rootCount')
  const pending = [{index:roots[0]!.i,depth:0}]
  while (pending.length) {
    const {index,depth} = pending.pop()!
    if (seen.has(index)) throw new ExcelHierarchyError(0,'cycle')
    seen.add(index)
    const category = tree.categories[index]!
    const prefix = depth === 0 ? '#' : '*'.repeat(depth)
    rows.push([category.firstName ? prefix+escape(category.firstName) : '',category.secondName ? prefix+escape(category.secondName) : ''])
    for (const card of tree.cards.filter(c => c.category === index).sort((a,b)=>a.row-b.row)) rows.push([escape(card.first.text),escape(card.second.text)])
    const children = tree.categories.map((c,i)=>({c,i})).filter(({c})=>c.parent===index).sort((a,b)=>b.c.row-a.c.row)
    for (const {i} of children) pending.push({index:i,depth:depth+1})
  }
  if (seen.size!==tree.categories.length || tree.cards.some(c=>!seen.has(c.category))) throw new ExcelHierarchyError(0,'orphan')
  return rows
}
