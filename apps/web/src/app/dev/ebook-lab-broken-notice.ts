import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '@memox/ebook-templates/dev-fixtures'
import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { useMemo } from 'react'

import { replacedBlockCounts, resolveChapterDocument } from '@/features/ebooks'

const LAB_BROKEN_NOTICE_DOCUMENT = JSON.stringify({
  ...KOREAN_GENERAL_UNIT1_DOCUMENT,
  pages: [
    {
      pageId: 'lab-broken',
      pageOrder: 1,
      pageLabel: '225',
      pageKind: 'exercise',
      blocks: [
        { blockId: 'lab-broken-heading', kind: 'section-heading', payload: { title: '가족' } },
        {
          blockId: 'lab-broken-fill',
          kind: 'exercise-fill',
          exerciseVersion: 1,
          payload: { items: [{ itemId: 'lab-broken-fill-1', acceptedAnswers: ['할아버지'] }] },
        },
        { blockId: 'lab-future-widget', kind: 'future-widget', payload: {} },
      ],
    },
  ],
})

export function useLabBrokenNotice(): { document: EbookChapterDocument; unsupported: number; broken: number } | null {
  return useMemo(() => {
    if (window.location.hash !== '#notice=broken') return null
    const gate = resolveChapterDocument(LAB_BROKEN_NOTICE_DOCUMENT)
    if (gate.state !== 'ready') return null
    return { document: gate.document, ...replacedBlockCounts(gate) }
  }, [])
}
