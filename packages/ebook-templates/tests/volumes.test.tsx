import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT, KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI } from '../fixtures/korean-general-book1-unit1.ts'
import { EbookChapterRenderer, type EbookRuntimeHost, type EbookUiControls } from '../src/core/renderer/index.ts'
import {
  ebookChapterDocumentSchema,
  translationKey,
  validateCustomBlockPayload,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { listRegisteredVolumes, loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

const controls: EbookUiControls = {
  Button: ({ children, onClick, disabled, ariaLabel }) => (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
      {children}
    </button>
  ),
  Input: ({ value, onChange, ariaLabel }) => <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
  Textarea: ({ value, onChange, ariaLabel }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
}

const host: EbookRuntimeHost = {
  sessionContext: { ebookId: 'korean-general-1', chapterId: 'unit-1', revisionId: 'pilot-v0' },
  t: (k) => k,
  controls,
  resolveMediaUrl: () => null,
  answers: {},
  onAnswerChange: vi.fn(),
  onCheckBlock: vi.fn(),
  onRequestResetBlock: vi.fn(),
  savedVocabKeys: new Set(['u1-v-kr']),
  onOpenVocab: vi.fn(),
  onPlayAudio: vi.fn(),
  audioState: { activeCueId: null, status: 'idle' },
  showTranslation: true,
  translationLang: 'vi',
  translations: KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI,
}

describe('Volume packs korean-general/book-1 & korean-general/book-2 (WBS-EBK-PLT-01, PLT-02)', () => {
  it('validates the full 10-page Unit 1 pilot fixture against ebookChapterDocumentSchema', () => {
    const parsed = ebookChapterDocumentSchema.safeParse(KOREAN_GENERAL_UNIT1_DOCUMENT)
    expect(parsed.success).toBe(true)
    expect(KOREAN_GENERAL_UNIT1_DOCUMENT.pages).toHaveLength(10)
  })

  it('lazy-loads korean-general/book-1 and renders crafted mode + custom pronunciation-rule-box + scoped data-book', async () => {
    expect(listRegisteredVolumes().map((v) => v.templateKey)).toEqual([
      'korean-general/book-1',
      'korean-general/book-2',
      'korean-general/book-3',
      'korean-general/book-4',
      'korean-general/book-5',
      'korean-general/book-6',
      'topik/topik-2-recipe',
      'korean-grammar-in-use/beginner',
      'korean-grammar-in-use/intermediate',
      'korean-grammar-in-use/advanced',
      'sejong/1',
    ])
    const book1Volume = await loadVolumeDefinition('korean-general/book-1')
    expect(book1Volume).not.toBeNull()

    const customBlock = KOREAN_GENERAL_UNIT1_DOCUMENT.pages[7]!.blocks[1]!
    if (customBlock.kind === 'custom') {
      expect(validateCustomBlockPayload(customBlock.payload.customTypeId, customBlock.payload.payloadVersion, customBlock.payload.data).status).toBe('valid')
    }

    const { container } = render(<EbookChapterRenderer document={KOREAN_GENERAL_UNIT1_DOCUMENT} host={host} volume={book1Volume} mode="crafted" />)
    expect(container.querySelector('[data-book="korean-general/book-1"]')).not.toBeNull()
    expect(screen.getByText('Quy tắc phát âm')).toBeTruthy()
    expect(screen.getByText('[한구거]')).toBeTruthy()
  })

  it('switches cleanly to korean-general/book-2 volume variant on the same semantic chapter with custom-block fallbackText', async () => {
    const book2Volume = await loadVolumeDefinition('korean-general/book-2')
    expect(book2Volume).not.toBeNull()
    const { container } = render(<EbookChapterRenderer document={KOREAN_GENERAL_UNIT1_DOCUMENT} host={host} volume={book2Volume} mode="crafted" />)
    expect(container.querySelector('[data-book="korean-general/book-2"]')).not.toBeNull()
    expect(container.querySelector('[data-ebook-custom-fallback="korean-general/book-1:pronunciation-rule-box"]')).not.toBeNull()
  })

  it('uses host.t("ebook.chapter.badgePrefix") in Book 1 ChapterHeader, localizes pronunciation-rule-box via customField keys, exposes HangeulStrokeTable, and scopes chapterAccent', async () => {
    const book1Volume = await loadVolumeDefinition('korean-general/book-1')
    expect(book1Volume).not.toBeNull()
    expect(book1Volume?.kit.optionalCapabilities?.HangeulStrokeTable).toBeTypeOf('function')

    const enDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      chapterAccent: 'tertiary',
      pages: [
        {
          pageId: 'p-en-1',
          pageOrder: 1,
          pageLabel: '31',
          pageKind: 'chapter-opener',
          blocks: [
            {
              blockId: 'b-head',
              kind: 'section-heading',
              payload: { badge: '02', title: '학교', level: 1 },
            },
            {
              blockId: 'b-tip',
              kind: 'page-note',
              payload: { tone: 'tip' },
            },
            {
              blockId: 'b-pron-pure',
              kind: 'custom',
              payload: {
                customTypeId: 'korean-general/book-1:pronunciation-rule-box',
                payloadVersion: 1,
                fallbackText: '한국어 [한구거]',
                data: {
                  examples: [{ written: '한국어', spoken: '한구거' }],
                },
              },
            },
          ],
        },
      ],
    }

    const enHost: EbookRuntimeHost = {
      ...host,
      t: (key) => {
        if (key === 'ebook.chapter.badgePrefix') return 'UNIT'
        if (key === 'ebook.tip.badge') return 'TIPS'
        return key
      },
      translationLang: 'en',
      translations: {
        [translationKey.block('b-head')]: 'School',
        [translationKey.note('b-tip')]: 'Use polite endings in class.',
        [translationKey.customField('b-pron-pure', 'tabLabel')]: 'Pronunciation Rule',
        [translationKey.customField('b-pron-pure', 'ruleText')]: 'Final consonants carry over before vowels.',
      },
    }

    const { container } = render(<EbookChapterRenderer document={enDoc} host={enHost} volume={book1Volume} mode="crafted" />)
    expect(container.querySelector('[data-book="korean-general/book-1"][data-chapter-accent="tertiary"]')).not.toBeNull()
    expect(screen.getByText('UNIT')).toBeTruthy()
    expect(screen.queryByText('BÀI')).toBeNull()
    expect(screen.getByText('TIPS')).toBeTruthy()
    expect(screen.getByText('Pronunciation Rule')).toBeTruthy()
    expect(screen.getByText('Final consonants carry over before vowels.')).toBeTruthy()
  })

  it('stretches StepSubBar badge with self-stretch (no fixed h-9) and localizes Book1HangeulStrokeTable headers via host.t', async () => {
    const book1Volume = await loadVolumeDefinition('korean-general/book-1')
    expect(book1Volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-subbar',
          pageOrder: 1,
          pageLabel: '36',
          pageKind: 'practice-page',
          blocks: [
            {
              blockId: 'b-step-1',
              kind: 'section-heading',
              payload: { badge: '1', title: '알아봅시다', subtitle: 'Tìm hiểu bài học rất dài', level: 2 },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={host} volume={book1Volume} mode="crafted" />)
    const badge = container.querySelector('.kg-subbar-badge')
    expect(badge).not.toBeNull()
    expect(badge?.className).toContain('self-stretch')
    expect(badge?.className).not.toContain('h-9')

    const StrokeTable = book1Volume!.kit.optionalCapabilities!.HangeulStrokeTable!
    const customDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-hangeul',
          pageOrder: 1,
          pageLabel: '12',
          pageKind: 'alphabet-page',
          blocks: [
            {
              blockId: 'b-hangeul-custom',
              kind: 'custom',
              payload: {
                customTypeId: 'korean-general/book-1:hangeul-table',
                payloadVersion: 1,
                fallbackText: 'ㄱ',
                data: {},
              },
            },
          ],
        },
      ],
    }

    const localizedHost: EbookRuntimeHost = {
      ...host,
      t: (key) => {
        if (key === 'ebook.hangeul.colGlyph') return 'Letter'
        if (key === 'ebook.hangeul.colSound') return 'Pronunciation'
        if (key === 'ebook.hangeul.colStrokes') return 'Stroke order'
        return key
      },
    }

    render(
      <EbookChapterRenderer
        document={customDoc}
        host={localizedHost}
        volume={{
          ...book1Volume!,
          customBlockRenderers: {
            'korean-general/book-1:hangeul-table': () => (
              <StrokeTable caption="Consonants" rows={[{ glyph: 'ㄱ', name: '기역', romanization: 'g/k', strokes: ['→↓'] }]} />
            ),
          },
        }}
        mode="crafted"
      />,
    )

    expect(screen.getByText('Letter')).toBeTruthy()
    expect(screen.getByText('Pronunciation')).toBeTruthy()
    expect(screen.getByText('Stroke order')).toBeTruthy()
    expect(screen.queryByText('자모')).toBeNull()
  })
})
