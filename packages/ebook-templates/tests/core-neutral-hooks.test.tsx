import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

const host: EbookRuntimeHost = {
  sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
  t: (key) => key,
  controls: { Button: () => null, Input: () => null, Textarea: () => null },
  resolveMediaUrl: () => null,
  answers: {},
  onAnswerChange: vi.fn(),
  onCheckBlock: vi.fn(),
  onRequestResetBlock: vi.fn(),
  savedVocabKeys: new Set(),
  onOpenVocab: vi.fn(),
  onPlayAudio: vi.fn(),
  audioState: { activeCueId: null, status: 'idle' },
  showTranslation: true,
  translationLang: 'vi',
  translations: { 'line:hk-br-1': 'dòng một', 'line:hk-mail-1': 'thư một', 'line:hk-mail-2': 'trích', 'line:hk-sms-1': 'tin một', 'line:hk-ex-2': 'chú thích' },
}

const artifact = (variant: string, id: string, lines: readonly string[]) => ({
  kind: 'artifact-card' as const,
  blockId: `hk-${id}`,
  payload: { variant, title: '모임 안내', lines: lines.map((text, idx) => ({ lineId: `hk-${id}-${String(idx + 1)}`, text })) },
})

const DOCUMENT: EbookChapterDocument = ebookChapterDocumentSchema.parse({
  schemaVersion: 1,
  templateKey: 'topik/topik-2-recipe',
  pages: [
    {
      pageId: 'hk-p1',
      pageOrder: 1,
      pageLabel: '1',
      pageKind: 'lesson',
      blocks: [
        artifact('browser-window', 'br', ['토요일에 도서관에서 만납니다.', '같이 공부할 분을 찾습니다.']),
        artifact('email', 'mail', ['이번 모임은 회의실에서 합니다.', '> 모임은 몇 시에 시작해요?', '저녁 일곱 시에 시작합니다.']),
        artifact('sms', 'sms', ['내일 세 시에 만나요.', '장소는 도서관 앞입니다.']),
        {
          kind: 'example-box',
          blockId: 'hk-ex',
          payload: {
            lines: [
              { lineId: 'hk-ex-1', text: '읽지 말고 고르십시오', role: 'callout' },
              { lineId: 'hk-ex-2', text: '① 비교　② 비교', role: 'caption' },
            ],
          },
        },
      ],
    },
  ],
})

async function renderBook(): Promise<HTMLElement> {
  const volume = await loadVolumeDefinition('topik/topik-2-recipe')
  return render(<EbookChapterRenderer document={DOCUMENT} host={host} volume={volume} mode="crafted" activePageId={null} />).container
}

const all = (root: ParentNode, selector: string): Element[] => [...root.querySelectorAll(selector)]

/**
 * A series styles a part of a Core block through the attribute Core puts on that part, never through the tags around it. Each case
 * sets the tag path a series stylesheet used to follow beside the attribute that replaces it: the two pick the very same elements.
 */
describe('the neutral hooks of Core a series stylesheet may hold on to', () => {
  it('marks the printed text of every line of an artifact drawn as paragraphs', async () => {
    const block = (await renderBook()).querySelector('[data-artifact-variant="browser-window"]')!
    const byTags = all(block, '[data-artifact-lines] > div > span > span:first-child')
    expect(byTags).toHaveLength(2)
    expect(all(block, '[data-artifact-lines] [data-artifact-line-text]')).toEqual(byTags)
  })

  it('marks the printed text of a mail line, and a quoted line sits inside [data-artifact-quote]', async () => {
    const block = (await renderBook()).querySelector('[data-artifact-variant="email"]')!
    const byTags = all(block, '[data-artifact-lines] > div > span > span:first-child')
    expect(byTags.map((el) => el.textContent)).toEqual(['이번 모임은 회의실에서 합니다.', '저녁 일곱 시에 시작합니다.'])
    const marked = all(block, '[data-artifact-lines] [data-artifact-line-text]')
    expect(marked).toHaveLength(3)
    expect(marked.filter((el) => el.closest('[data-artifact-quote]') === null)).toEqual(byTags)
  })

  it('marks the printed text of a text-message bubble, not its translation', async () => {
    const block = (await renderBook()).querySelector('[data-artifact-variant="sms"]')!
    const byTags = all(block, '.eb-artifact-sms-bubble > p:not(.eb-muted-ink)')
    expect(byTags).toHaveLength(2)
    expect(all(block, '.eb-artifact-sms-bubble [data-artifact-line-text]')).toEqual(byTags)
    expect(all(block, '.eb-artifact-sms-bubble > p.eb-muted-ink')).toHaveLength(1)
  })

  it('marks every caption under an example frame, and the printed text inside it', async () => {
    const box = (await renderBook()).querySelector('[data-example-captioned]')!
    const byTags = all(box, ':scope > div:not(.tr-example)')
    expect(byTags).toHaveLength(1)
    expect(all(box, ':scope > [data-line-role="caption"]')).toEqual(byTags)
    const textByTags = all(box, ':scope > div:not(.tr-example) p')
    expect(textByTags).toHaveLength(1)
    expect(all(box, ':scope > [data-line-role="caption"] [data-slot="source-text"]')).toEqual(textByTags)
  })
})
