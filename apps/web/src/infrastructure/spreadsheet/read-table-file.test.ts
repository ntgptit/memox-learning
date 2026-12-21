import { describe, expect, it } from 'vitest'

import { readImportRows } from './read-table-file'

const fileOf = (text: string, name = 'words.csv') => new File([new TextEncoder().encode(text)], name, { type: 'text/csv' })

describe('readImportRows', () => {
  it('reads a comma separated file with quoted cells and a header', async () => {
    const rows = await readImportRows(fileOf('word,meaning\n"hello, you",xin chào\ngoodbye,tạm biệt\n'))
    expect(rows).toEqual([['word', 'meaning'], ['hello, you', 'xin chào'], ['goodbye', 'tạm biệt']])
  })

  it('reads a tab separated file with Korean text', async () => {
    const rows = await readImportRows(fileOf('안녕하세요\txin chào\n감사합니다\tcảm ơn\n', 'words.tsv'))
    expect(rows).toEqual([['안녕하세요', 'xin chào'], ['감사합니다', 'cảm ơn']])
  })
})
