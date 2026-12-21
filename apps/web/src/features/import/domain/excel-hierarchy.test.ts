import { describe, expect, it } from 'vitest'
import { parseExcelHierarchyRows, serializeExcelHierarchy } from './excel-hierarchy'

const rows = [['#Root','#Gốc'],['*A','*Một'],['**B','**Hai'],['***C','***Ba'],['same','one'],['same','two'],['**D','**Bốn'],['word2','meaning2'],['*E','*Năm'],['word3','meaning3']]
describe('Excel hierarchy', () => {
  it('preserves depth, siblings, empty parents, bilingual labels, duplicates and order', () => {
    const tree = parseExcelHierarchyRows(rows)
    expect(tree.categories.map(c => [c.firstName,c.parent])).toEqual([['Root',null],['A',0],['B',1],['C',2],['D',1],['E',0]])
    expect(tree.cards.map(c => [c.category,c.first.text])).toEqual([[3,'same'],[3,'same'],[4,'word2'],[5,'word3']])
    expect(serializeExcelHierarchy(tree)).toEqual(rows)
  })
  it.each([
    [], [['#R','#R'],['**bad','**bad']], [['#R','#R'],['#R2','#R2']],
    [['#R','#R'],['*A','**B']], [['#','#']], [['a','b']]
  ])('rejects malformed/ambiguous structure %j', (...input) => {
    expect(() => parseExcelHierarchyRows(input as string[][])).toThrow()
  })
  it('handles blank/incomplete rows explicitly and provides an implicit named root', () => {
    const tree = parseExcelHierarchyRows([['*A',''],['',''],['x',''],['x','y']], {firstName:'Root',secondName:'Gốc'})
    expect(tree.skippedRows).toEqual([2,3])
    expect(tree.categories[1]?.secondName).toBe('')
    expect(tree.cards).toHaveLength(1)
  })
  it('escapes literal reserved prefixes without losing text', () => {
    const literal = [['#R','#R'],['\\*word','\\#meaning'],['\\\\path','a*b']]
    expect(serializeExcelHierarchy(parseExcelHierarchyRows(literal))).toEqual(literal)
  })
  it('preserves literal reserved prefixes in native category names without changing parents', () => {
    const tree = parseExcelHierarchyRows([['#R','#R'],['*A','*A'],['*B','*B'],['*C','*C']])
    tree.categories[2]!.firstName = '*B'
    tree.categories[3]!.firstName = '*C'
    const again = parseExcelHierarchyRows(serializeExcelHierarchy(tree))
    expect(again.categories.map(c=>[c.firstName,c.parent])).toEqual(tree.categories.map(c=>[c.firstName,c.parent]))
  })
  it('handles a large deeply nested dataset without flattening or recursive stack overflow', () => {
    const nested = [['#Root','#Root'],...Array.from({length:1500},(_,i)=>['*'.repeat(i+1)+'A','*'.repeat(i+1)+'B']),['word','meaning']]
    const tree = parseExcelHierarchyRows(nested)
    expect(tree.cards[0]?.category).toBe(1500)
    expect(serializeExcelHierarchy(tree)).toEqual(nested)
  })
  it('includes the synthesized root in the row budget so every accepted import remains exportable', () => {
    const implicit = {firstName:'Root',secondName:'Root'}
    expect(()=>parseExcelHierarchyRows(Array.from({length:5000},()=>['a','b']),implicit)).toThrow()
    const rows = Array.from({length:4999},()=>['a','b'])
    const exported = serializeExcelHierarchy(parseExcelHierarchyRows(rows,implicit))
    expect(exported).toHaveLength(5000)
    expect(parseExcelHierarchyRows(exported).cards).toHaveLength(4999)
  })
  it('rejects whitespace that repositories would silently trim and oversized inputs', () => {
    expect(() => parseExcelHierarchyRows([['#R','#R'],[' word ','meaning']])).toThrow()
    expect(() => parseExcelHierarchyRows(Array.from({length:5001},()=>['a','b']))).toThrow()
  })
})
