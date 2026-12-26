import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { fallbackReadingKit } from '../src/core/kit/reading/index.tsx'
import { EbookChapterRenderer, type EbookRuntimeHost, type EbookVolumeDefinition } from '../src/core/renderer/index.ts'
import { CORE_BLOCK_KINDS, type EbookChapterDocument } from '../src/schema.ts'

afterEach(cleanup)

const BOOK = 'topik/topik-2-recipe'
const SECRET = 'SECRET_LINE_OF_THE_TRANSCRIPT'
const RAW_FALLBACK = 'RAW_FALLBACK_TEXT_OF_THE_AUTHOR'
const HINT = 'ebook.studyGuide.afterCheckHint'

const DOCUMENT = {
  schemaVersion: 1,
  templateKey: BOOK,
  pages: [
    {
      pageId: 'p1',
      pageOrder: 1,
      pageLabel: '131',
      pageKind: 'exercise-page',
      blocks: [
        {
          blockId: 'ex1',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            items: [
              {
                itemId: 'q1',
                prompt: '들은 내용으로 알맞은 것을 고르십시오.',
                options: [
                  { optionId: 'q1-o1', label: '①' },
                  { optionId: 'q1-o2', label: '②' },
                ],
                correctOptionIds: ['q1-o1'],
              },
            ],
          },
        },
        {
          blockId: 'lt1',
          kind: 'custom',
          payload: {
            customTypeId: `${BOOK}:listening-transcript`,
            payloadVersion: 1,
            fallbackText: RAW_FALLBACK,
            data: { title: '듣기 대본', speakers: [{ speakerId: 'm', name: '남자' }], lines: [{ lineId: 'l1', speakerId: 'm', text: SECRET }] },
          },
        },
      ],
    },
  ],
} as unknown as EbookChapterDocument

const CHECKED: EbookRuntimeHost['answers'] = {
  'ex1:q1': { value: { kind: 'choice', optionIds: ['q1-o1'] }, checked: true, exerciseVersion: 1 },
}

function makeHost(answers: EbookRuntimeHost['answers'] = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls: { Button: () => null, Input: () => null, Textarea: () => null },
    resolveMediaUrl: () => null,
    answers,
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: false,
    translations: {},
  }
}

const KIT_WITHOUT_THE_BLOCK: EbookVolumeDefinition = {
  templateKey: BOOK,
  templateVersion: 3,
  kitVersion: 1,
  supportedSchemaVersions: [1],
  supportedBlockKinds: CORE_BLOCK_KINDS,
  modes: ['crafted', 'reading'],
  kit: fallbackReadingKit,
}

const CASES = [
  ['no kit loaded, crafted', null, 'crafted'],
  ['no kit loaded, reading', null, 'reading'],
  ['the fallback reading kit, crafted', KIT_WITHOUT_THE_BLOCK, 'crafted'],
  ['the fallback reading kit, reading', KIT_WITHOUT_THE_BLOCK, 'reading'],
] as const

describe('the listening transcript of TOPIK stays locked where no kit of the series draws it', () => {
  it.each(CASES)('%s: prints neither the transcript nor the text of the author before the check', (_name, volume, mode) => {
    const { container } = render(<EbookChapterRenderer document={DOCUMENT} host={makeHost()} volume={volume} mode={mode} />)
    const block = container.querySelector('[data-block="lt1"]')
    expect(block).not.toBeNull()
    expect(container.textContent).not.toContain(SECRET)
    expect(container.textContent).not.toContain(RAW_FALLBACK)
    expect(block?.textContent).toContain(HINT)
  })

  it.each(CASES)('%s: prints the text of the author, and still no line, once the exercise is checked', (_name, volume, mode) => {
    const { container } = render(<EbookChapterRenderer document={DOCUMENT} host={makeHost(CHECKED)} volume={volume} mode={mode} />)
    expect(container.querySelector('[data-block="lt1"]')?.textContent).toContain(RAW_FALLBACK)
    expect(container.textContent).not.toContain(SECRET)
  })
})
