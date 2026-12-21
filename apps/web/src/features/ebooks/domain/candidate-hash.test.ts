import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { describe, expect, it } from 'vitest'

import { canonicalizeJson, computeCandidateHash } from './candidate-hash'

const BASE_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  direction: 'ltr',
  pages: [
    {
      pageId: 'u1-p01',
      pageOrder: 1,
      pageLabel: '31',
      side: 'right',
      pageKind: 'chapter-opener',
      blocks: [
        {
          blockId: 'u1-b01',
          kind: 'section-heading',
          payload: { badge: '01', title: '소개', level: 1 },
        },
      ],
    },
  ],
}

describe('canonicalizeJson', () => {
  it('produces identical output regardless of object key order at any depth', () => {
    const a = { b: 1, a: { z: true, m: 'hi' }, list: [{ y: 2, x: 1 }] }
    const b = { list: [{ x: 1, y: 2 }], a: { m: 'hi', z: true }, b: 1 }
    expect(canonicalizeJson(a)).toBe(canonicalizeJson(b))
  })
})

describe('computeCandidateHash', () => {
  it('returns the same 64-char SHA-256 hex digest regardless of object key insertion order', async () => {
    const reorderedDoc = {
      pages: [
        {
          blocks: [
            {
              payload: { level: 1, title: '소개', badge: '01' },
              kind: 'section-heading',
              blockId: 'u1-b01',
            },
          ],
          pageKind: 'chapter-opener',
          side: 'right',
          pageLabel: '31',
          pageOrder: 1,
          pageId: 'u1-p01',
        },
      ],
      direction: 'ltr',
      templateKey: 'korean-general/book-1',
      schemaVersion: 1,
    } as EbookChapterDocument

    const hashA = await computeCandidateHash({
      schemaVersion: 1,
      minTemplateVersion: '1.0.0',
      document: BASE_DOC,
      translations: { vi: { 'line:a': 'Xin chào', 'line:b': 'Tạm biệt' }, en: { 'line:a': 'Hello' } },
      mediaAssetIds: ['00000000-0000-4000-8000-000000000001'],
    })
    const hashB = await computeCandidateHash({
      schemaVersion: 1,
      minTemplateVersion: '1.0.0',
      document: reorderedDoc,
      translations: { en: { 'line:a': 'Hello' }, vi: { 'line:b': 'Tạm biệt', 'line:a': 'Xin chào' } },
      mediaAssetIds: ['00000000-0000-4000-8000-000000000001'],
    })

    expect(hashA).toMatch(/^[0-9a-f]{64}$/)
    expect(hashA).toBe(hashB)
  })

  it('changes when source text or translations change even if mediaAssetIds are identical', async () => {
    const base = await computeCandidateHash({
      schemaVersion: 1,
      minTemplateVersion: '1.0.0',
      document: BASE_DOC,
      translations: { vi: { 'line:a': 'Xin chào' } },
      mediaAssetIds: ['00000000-0000-4000-8000-000000000001'],
    })
    const changedTranslation = await computeCandidateHash({
      schemaVersion: 1,
      minTemplateVersion: '1.0.0',
      document: BASE_DOC,
      translations: { vi: { 'line:a': 'Xin chào bạn' } },
      mediaAssetIds: ['00000000-0000-4000-8000-000000000001'],
    })
    const changedDoc = await computeCandidateHash({
      schemaVersion: 1,
      minTemplateVersion: '1.0.0',
      document: {
        ...BASE_DOC,
        pages: [
          {
            ...BASE_DOC.pages[0]!,
            blocks: [
              {
                blockId: 'u1-b01',
                kind: 'section-heading',
                payload: { badge: '01', title: '인사', level: 1 },
              },
            ],
          },
        ],
      },
      translations: { vi: { 'line:a': 'Xin chào' } },
      mediaAssetIds: ['00000000-0000-4000-8000-000000000001'],
    })

    expect(changedTranslation).not.toBe(base)
    expect(changedDoc).not.toBe(base)
  })
})
