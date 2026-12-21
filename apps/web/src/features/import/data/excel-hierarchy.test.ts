import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { readSheet } from 'read-excel-file/universal'
import { read, utils, write } from 'xlsx'
import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { parseExcelHierarchyRows, serializeExcelHierarchy } from '../domain/excel-hierarchy'
import { readHierarchyWorkbook, writeHierarchyWorkbook, importExcelHierarchy, loadExcelHierarchy } from './excel-hierarchy'

const original = readFileSync(new URL('../../../../tests/fixtures/korean-vocabulary.xlsx', import.meta.url))
const owner = '00000000-0000-4000-8000-00000000000a'
const languages = {firstLanguageId:1,secondLanguageId:2}
async function db() {
  const database = new SqliteTestDatabase(localSchemaSql())
  await database.execute("INSERT INTO languages (id,code,name) VALUES ('1','ko','Korean'),('2','vi','Vietnamese')")
  await database.execute("INSERT INTO srs_boxes (id,position,review_interval_ms,progress_percent,created_at) VALUES ('b0',0,0,0,'2026-01-01')")
  return database
}
const bytes = (b: Uint8Array) => b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer

describe('original exported workbook golden regression', () => {
  it('preserves every original cell through parser, DB, export, independent reader and reimport', async () => {
    expect(createHash('sha256').update(original).digest('hex')).toBe('5e5f12b8a7097a205ec7958536fcd6cc268e2098f47768cff56909421562be88')
    const rows = await readHierarchyWorkbook(bytes(original))
    const independent = await readSheet(bytes(original))
    expect(rows).toEqual(independent)
    expect(rows).toHaveLength(3395)
    expect(rows[2506]).toEqual(['*Lexis_Korea','*Lexis_Korean'])
    const tree = parseExcelHierarchyRows(rows)
    expect(tree.categories).toHaveLength(106)
    const depths:number[]=[]
    for (const c of tree.categories) depths.push(c.parent===null ? 0 : depths[c.parent]!+1)
    expect([1,2,3].map(d=>depths.filter(n=>n===d).length)).toEqual([5,25,75])
    expect(tree.cards).toHaveLength(3289)
    expect(tree.skippedRows).toEqual([])
    expect(serializeExcelHierarchy(tree)).toEqual(rows)
    const database = await db()
    const result = await importExcelHierarchy(database,owner,tree,languages)
    expect(result.created).toBe(3289)
    const loaded = await loadExcelHierarchy(database,result.deck.id)
    expect(serializeExcelHierarchy(loaded)).toEqual(rows)
    const generated = await writeHierarchyWorkbook(loaded)
    const independentlyRead = await readSheet(generated)
    expect(independentlyRead).toEqual(independent)
    const again = parseExcelHierarchyRows(await readHierarchyWorkbook(generated))
    expect(serializeExcelHierarchy(again)).toEqual(rows)
    const second = await importExcelHierarchy(database,owner,again,languages)
    expect(second.deck.id).not.toBe(result.deck.id)
    expect(await database.getAll('SELECT id FROM cards')).toHaveLength(6578)
    expect(await database.getAll('SELECT id FROM decks')).toHaveLength(212)
    expect(serializeExcelHierarchy(await loadExcelHierarchy(database,second.deck.id))).toEqual(rows)
    console.info('Golden XLSX SHA256:',createHash('sha256').update(original).digest('hex'),'rows=3395 roots=1 children=105 cards=3289; exact cells verified including DB round trip')
  },60000)
  it('rolls back all categories and cards when a later card fails validation', async () => {
    const database = await db()
    const tree = parseExcelHierarchyRows([['#R','#R'],['*A','*A'],['x','y'],['*B','*B'],['z','t']])
    tree.cards[1]!.first.text = ''
    await expect(importExcelHierarchy(database,owner,tree,languages)).rejects.toThrow()
    for (const table of ['decks','cards','card_sides','card_progress']) expect(await database.getAll(`SELECT id FROM ${table}`)).toHaveLength(0)
  })
  it('rejects multiple sheets, extra populated columns, empty/corrupt files', async () => {
    const workbook = utils.book_new()
    utils.book_append_sheet(workbook,utils.aoa_to_sheet([['#R','#R']]),'one')
    utils.book_append_sheet(workbook,utils.aoa_to_sheet([['x','y']]),'two')
    await expect(readHierarchyWorkbook(write(workbook,{type:'array',bookType:'xlsx'}))).rejects.toThrow()
    await expect(readHierarchyWorkbook(new ArrayBuffer(0))).rejects.toThrow()
    const formulas = utils.book_new()
    const sheet = utils.aoa_to_sheet([['#R','#R'],['x','y']])
    sheet['A2'] = {t:'n',f:'1+1',v:2}
    utils.book_append_sheet(formulas,sheet,'one')
    await expect(readHierarchyWorkbook(write(formulas,{type:'array',bookType:'xlsx'}))).rejects.toThrow()
    expect(()=>parseExcelHierarchyRows([['#R','#R','unmapped']])).toThrow()
  })
  it('writes formula-like card text as literal strings and round-trips reserved prefixes', async () => {
    const tree = parseExcelHierarchyRows([['#R','#R'],['=1+1','+2'],['\\*literal','\\#literal']])
    const exported = await writeHierarchyWorkbook(tree)
    const workbook = read(exported,{type:'array'})
    expect(workbook.Sheets[workbook.SheetNames[0]!]!['A2']).toMatchObject({t:'s',v:'=1+1'})
    expect(serializeExcelHierarchy(parseExcelHierarchyRows(await readHierarchyWorkbook(exported)))).toEqual(serializeExcelHierarchy(tree))
  })
})
