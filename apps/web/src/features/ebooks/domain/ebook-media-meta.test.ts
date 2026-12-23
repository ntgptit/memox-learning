import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { describe, expect, it } from 'vitest'

import { buildDocumentMediaMetaResolver } from './ebook-media-meta'

const SAMPLE_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-grammar-in-use/advanced',
  pages: [
    {
      pageId: 'p1',
      pageOrder: 1,
      pageLabel: '1',
      pageKind: 'lesson',
      blocks: [
        {
          blockId: 'b-img',
          kind: 'illustration',
          payload: { assetId: 'slot-hero', alt: '한국어 설명' },
        },
        {
          blockId: 'b-drill',
          kind: 'speaking-drill',
          payload: {
            modelAssetId: 'slot-drill',
            modelLines: [{ lineId: 'ml-1', speaker: '가', text: '안녕하세요.' }],
          },
        },
        {
          blockId: 'b-fill',
          kind: 'exercise-fill',
          exerciseVersion: 1,
          payload: {
            groups: [
              {
                groupId: 'g1',
                assetId: 'slot-g1',
                alt: '첫 그림',
                items: [{ itemId: 'i1', segments: [{ kind: 'blank', blankId: 'bl1', acceptedAnswers: ['답'] }] }],
              },
              {
                groupId: 'g2',
                assetId: 'slot-g2',
                alt: '둘 그림',
                items: [{ itemId: 'i2', segments: [{ kind: 'blank', blankId: 'bl2', acceptedAnswers: ['답'] }] }],
              },
            ],
          },
        },
      ],
    },
  ],
}

describe('buildDocumentMediaMetaResolver (UO-36)', () => {
  it('resolves localized alt from chapter translations when showTranslation is enabled', () => {
    const resolve = buildDocumentMediaMetaResolver(
      SAMPLE_DOC,
      {
        'alt:b-img': 'English hero description',
        'alt:b-drill': 'English drill scene',
        'groupAlt:b-fill:g1': 'First group picture',
      },
      true,
    )

    expect(resolve('slot-hero')).toEqual({ alt: 'English hero description' })
    expect(resolve('slot-drill')).toEqual({ alt: 'English drill scene' })
    expect(resolve('slot-g1')).toEqual({ alt: 'First group picture' })
    expect(resolve('slot-g2')).toEqual({ alt: '둘 그림' })
    expect(resolve('unknown-slot')).toBeUndefined()
  })

  it('falls back to source alt when showTranslation is disabled', () => {
    const resolve = buildDocumentMediaMetaResolver(
      SAMPLE_DOC,
      {
        'alt:b-img': 'English hero description',
        'groupAlt:b-fill:g1': 'First group picture',
      },
      false,
    )

    expect(resolve('slot-hero')).toEqual({ alt: '한국어 설명' })
    expect(resolve('slot-g1')).toEqual({ alt: '첫 그림' })
  })
})
