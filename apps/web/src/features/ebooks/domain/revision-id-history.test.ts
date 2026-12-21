import { describe, expect, it } from 'vitest'

import { historicalDeletedIds } from './revision-id-history'

function doc(blockIds: readonly string[]) {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    direction: 'ltr',
    pages: [
      {
        pageId: 'u1-p01',
        pageOrder: 1,
        pageLabel: '1',
        side: 'right',
        pageKind: 'chapter-opener',
        blocks: blockIds.map((blockId) => ({ blockId, kind: 'divider', payload: {} })),
      },
    ],
  }
}

describe('historicalDeletedIds', () => {
  it('collects ids from older revisions that the newest revision no longer has', () => {
    const ids = historicalDeletedIds([doc(['u1-b01']), doc(['u1-b01', 'u1-b02']), doc(['u1-b03'])])
    expect([...ids].sort()).toEqual(['u1-b02', 'u1-b03'])
  })

  it('returns nothing for a single revision and skips unreadable documents', () => {
    expect(historicalDeletedIds([doc(['u1-b01'])]).size).toBe(0)
    expect([...historicalDeletedIds([doc(['u1-b01']), { broken: true }, doc(['u1-b09'])])]).toEqual(['u1-b09'])
  })
})
