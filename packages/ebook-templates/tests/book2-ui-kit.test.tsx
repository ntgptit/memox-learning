import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  type EbookRuntimeHost,
  type EbookUiControls,
} from '../src/core/renderer/index.ts'
import {
  ebookChapterDocumentSchema,
  translationKey,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { darkBlock } from './support/palette.ts'

afterEach(cleanup)

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const testControls: EbookUiControls = {
  Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
    <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
      {children}
    </button>
  ),
  Input: ({ value, onChange, placeholder, disabled, ariaLabel }) => (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
    />
  ),
  Textarea: ({ value, onChange, placeholder, disabled, ariaLabel }) => (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
    />
  ),
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'korean-general-2', chapterId: 'unit-01', revisionId: 'rev-1' },
    t: (key) => key,
    controls: testControls,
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
    translations: {},
    ...overrides,
  }
}

function book2Doc(blocks: EbookBlock[], accent: 'primary' | 'secondary' | 'tertiary' = 'primary'): EbookChapterDocument {
  const doc: EbookChapterDocument = {
    schemaVersion: 1,
    templateKey: 'korean-general/book-2',
    chapterAccent: accent,
    pages: [
      {
        pageId: 'b2-p1',
        pageOrder: 1,
        pageLabel: '18',
        side: 'left',
        pageKind: 'practice-page',
        blocks,
      },
    ],
  }
  expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
  return doc
}

describe('Book 2 UI Kit: Authentic Option A Palette & Shared Pronunciation Rule Box (WBS-B2-UI-02)', () => {
  it('aligns Book 2 Option A 3-accent palette tokens with Book 1 across light and dark modes', () => {
    const book1Css = readFileSync(join(pkgRoot, 'src/volumes/korean-general/book-1/styles/palette.css'), 'utf8')
    const book2Css = readFileSync(join(pkgRoot, 'src/volumes/korean-general/book-2/styles/palette.css'), 'utf8')

    expect(book2Css).toContain('[data-book="korean-general/book-2"]')
    expect(book2Css).toContain(darkBlock('[data-book="korean-general/book-2"]'))
    expect(book2Css).toContain('[data-book="korean-general/book-2"][data-chapter-accent="secondary"]')
    expect(book2Css).toContain(darkBlock('[data-book="korean-general/book-2"][data-chapter-accent="secondary"]'))
    expect(book2Css).toContain('[data-book="korean-general/book-2"][data-chapter-accent="tertiary"]')
    expect(book2Css).toContain(darkBlock('[data-book="korean-general/book-2"][data-chapter-accent="tertiary"]'))

    const normalizedBook1 = book1Css.replaceAll('korean-general/book-1', 'korean-general/book-2').replace(/\r\n/g, '\n').trim()
    const normalizedBook2 = book2Css.replace(/\r\n/g, '\n').trim()
    expect(normalizedBook2).toBe(normalizedBook1)

    const hexToLuminance = (hex: string): number => {
      const clean = hex.replace('#', '')
      const channels = [0, 2, 4].map((offset) => {
        const s = Number.parseInt(clean.slice(offset, offset + 2), 16) / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
    }
    const contrastRatio = (fg: string, bg: string): number => {
      const l1 = hexToLuminance(fg)
      const l2 = hexToLuminance(bg)
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
    }
    const parseTokens = (selector: string): Record<string, string> => {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const match = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(book2Css)
      expect(match, `missing block ${selector}`).not.toBeNull()
      const out: Record<string, string> = {}
      for (const line of match![1]!.split('\n')) {
        const m = /^\s*(--eb-[a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/.exec(line)
        if (m) out[m[1]!] = m[2]!
      }
      return out
    }

    const lightBase = parseTokens('[data-book="korean-general/book-2"]')
    const darkBase = parseTokens(darkBlock('[data-book="korean-general/book-2"]'))
    const modes = [
      { name: 'light-primary', tokens: lightBase },
      { name: 'light-secondary', tokens: { ...lightBase, ...parseTokens('[data-book="korean-general/book-2"][data-chapter-accent="secondary"]') } },
      { name: 'light-tertiary', tokens: { ...lightBase, ...parseTokens('[data-book="korean-general/book-2"][data-chapter-accent="tertiary"]') } },
      { name: 'dark-primary', tokens: darkBase },
      { name: 'dark-secondary', tokens: { ...darkBase, ...parseTokens(darkBlock('[data-book="korean-general/book-2"][data-chapter-accent="secondary"]')) } },
      { name: 'dark-tertiary', tokens: { ...darkBase, ...parseTokens(darkBlock('[data-book="korean-general/book-2"][data-chapter-accent="tertiary"]')) } },
    ]
    for (const { name, tokens } of modes) {
      expect(contrastRatio(tokens['--eb-ink']!, tokens['--eb-paper']!), `${name} ink/paper`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--eb-ink']!, tokens['--eb-surface-soft']!), `${name} ink/surface-soft`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--eb-ink']!, tokens['--eb-accent-soft']!), `${name} ink/accent-soft`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--eb-ink-muted']!, tokens['--eb-paper']!), `${name} muted/paper`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--eb-ink-muted']!, tokens['--eb-surface-soft']!), `${name} muted/surface-soft`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--eb-ink-muted']!, tokens['--eb-accent-soft']!), `${name} muted/accent-soft`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--eb-ink-accent']!, tokens['--eb-paper']!), `${name} accent-ink/paper`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--eb-ink-accent']!, tokens['--eb-accent-soft']!), `${name} accent-ink/accent-soft`).toBeGreaterThanOrEqual(4.5)
      if (name === 'light-primary') {
        expect(contrastRatio(tokens['--eb-ink-accent']!, tokens['--eb-accent-soft']!), `${name} safety margin`).toBeGreaterThanOrEqual(4.9)
      }
      expect(contrastRatio(tokens['--eb-badge-ink']!, tokens['--eb-badge-bg']!), `${name} badge`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--eb-banner-text']!, tokens['--eb-banner']!), `${name} banner`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--eb-subbar-ink']!, tokens['--eb-subbar']!), `${name} subbar`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--eb-field-edge']!, tokens['--eb-paper']!), `${name} field-edge`).toBeGreaterThanOrEqual(3)
    }

    const primitivesCss = readFileSync(join(pkgRoot, 'src/core/styles/primitives.css'), 'utf8')
    expect(primitivesCss).toMatch(/\.eb-audio-capsule\s*\{[^}]*border-color:\s*var\(--eb-field-edge\)/)
    expect(primitivesCss).toMatch(/\.eb-choice-btn\s*\{[^}]*border-color:\s*var\(--eb-field-edge\)/)
    expect(primitivesCss).toMatch(/\.eb-option-badge\s*\{[^}]*border:\s*1px solid var\(--eb-field-edge\)/)
  })

  it('renders korean-general/book-2:pronunciation-rule-box with crafted tab/box UI (not fallback) and reading mode', async () => {
    const book2Volume = await loadVolumeDefinition('korean-general/book-2')
    expect(book2Volume).not.toBeNull()

    const doc = book2Doc(
      [
        {
          blockId: 'b2-pron-1',
          kind: 'custom',
          payload: {
            customTypeId: 'korean-general/book-2:pronunciation-rule-box',
            payloadVersion: 1,
            fallbackText: '읽어요 [일거요]',
            data: {
              tabLabel: '발음 규칙',
              ruleText: '받침이 모음으로 시작하는 조사나 어미와 결합하면 연음됩니다.',
              examples: [
                { written: '읽어요', spoken: '일거요' },
                { written: '한국어', spoken: '한구거' },
              ],
            },
          },
        },
      ],
      'secondary',
    )

    const host = makeHost({
      translations: {
        [translationKey.customField('b2-pron-1', 'tabLabel')]: 'Quy tắc phát âm',
        [translationKey.customField('b2-pron-1', 'ruleText')]: 'Phụ âm cuối nối âm sang nguyên âm kế tiếp.',
      },
    })

    const { container, unmount } = render(
      <EbookChapterRenderer document={doc} host={host} volume={book2Volume} mode="crafted" />,
    )

    expect(container.querySelector('[data-book="korean-general/book-2"][data-chapter-accent="secondary"]')).not.toBeNull()
    expect(container.querySelector('[data-ebook-custom-fallback]')).toBeNull()
    const box = container.querySelector('[data-custom-block="pronunciation-rule-box"]')
    expect(box).not.toBeNull()
    const tab = box?.querySelector('.kg-pronunciation-tab')
    expect(tab?.textContent).toBe('발음 규칙 · Quy tắc phát âm')
    expect(tab?.id).toBeTruthy()
    expect(box?.getAttribute('aria-labelledby')).toBe(tab?.id)
    expect(box?.querySelector('.kg-paper')).not.toBeNull()
    expect(box?.querySelector('ul')?.className).toContain('border-[var(--eb-paper-edge)]')
    expect(box?.querySelector('ul')?.className).not.toContain('border-border/60')
    expect(screen.getByText('받침이 모음으로 시작하는 조사나 어미와 결합하면 연음됩니다.')).toBeTruthy()
    expect(screen.getByText('Phụ âm cuối nối âm sang nguyên âm kế tiếp.')).toBeTruthy()
    expect(screen.getByText('읽어요')).toBeTruthy()
    expect(screen.getByText('[일거요]')).toBeTruthy()
    expect(screen.getByText('[한구거]')).toBeTruthy()

    unmount()

    const hiddenHost = makeHost({
      showTranslation: false,
      translations: {
        [translationKey.customField('b2-pron-1', 'tabLabel')]: 'Quy tắc phát âm',
        [translationKey.customField('b2-pron-1', 'ruleText')]: 'Phụ âm cuối nối âm sang nguyên âm kế tiếp.',
      },
    })
    const { container: hiddenCrafted, unmount: unmountHiddenCrafted } = render(
      <EbookChapterRenderer document={doc} host={hiddenHost} volume={book2Volume} mode="crafted" />,
    )
    expect(hiddenCrafted.querySelector('.kg-pronunciation-tab')?.textContent).toBe('발음 규칙')
    expect(screen.getByText('받침이 모음으로 시작하는 조사나 어미와 결합하면 연음됩니다.')).toBeTruthy()
    expect(screen.queryByText('Quy tắc phát âm')).toBeNull()
    expect(screen.queryByText('Phụ âm cuối nối âm sang nguyên âm kế tiếp.')).toBeNull()
    unmountHiddenCrafted()

    const { container: readingContainer, unmount: unmountReading } = render(
      <EbookChapterRenderer document={doc} host={host} volume={book2Volume} mode="reading" />,
    )
    expect(readingContainer.querySelector('[data-ebook-custom-fallback]')).toBeNull()
    const readingBox = readingContainer.querySelector('[data-custom-block="pronunciation-rule-box"]')
    expect(readingBox).not.toBeNull()
    expect(readingBox?.getAttribute('aria-labelledby')).toBeTruthy()
    expect(readingBox?.textContent).toContain('발음 규칙')
    expect(readingBox?.textContent).toContain('Quy tắc phát âm')
    expect(screen.getByText('받침이 모음으로 시작하는 조사나 어미와 결합하면 연음됩니다.')).toBeTruthy()
    expect(screen.getByText('Phụ âm cuối nối âm sang nguyên âm kế tiếp.')).toBeTruthy()
    expect(screen.getByText('[일거요]')).toBeTruthy()
    unmountReading()

    const { container: hiddenReading } = render(
      <EbookChapterRenderer document={doc} host={hiddenHost} volume={book2Volume} mode="reading" />,
    )
    expect(hiddenReading.textContent).toContain('발음 규칙')
    expect(hiddenReading.textContent).not.toContain('Quy tắc phát âm')
    expect(hiddenReading.textContent).not.toContain('Phụ âm cuối nối âm sang nguyên âm kế tiếp.')
  })

  it('enforces volume namespace boundary when resolving custom block renderers', async () => {
    const book2Volume = await loadVolumeDefinition('korean-general/book-2')
    const crossVolumeDoc = book2Doc([
      {
        blockId: 'b2-cross-1',
        kind: 'custom',
        payload: {
          customTypeId: 'korean-general/book-1:pronunciation-rule-box',
          payloadVersion: 1,
          fallbackText: 'fallback text',
          data: {
            tabLabel: '발음 규칙',
            examples: [{ written: '읽어요', spoken: '일거요' }],
          },
        },
      },
    ])
    const { container } = render(
      <EbookChapterRenderer document={crossVolumeDoc} host={makeHost()} volume={book2Volume} mode="crafted" />,
    )
    expect(container.querySelector('[data-custom-block="pronunciation-rule-box"]')).toBeNull()
    expect(container.querySelector('[data-ebook-custom-fallback="korean-general/book-1:pronunciation-rule-box"]')).not.toBeNull()
  })
})

describe('Book 2 UI Kit: exercise-fill isContext dialogue rows & item.prompt', () => {
  it('numbers only gradable items sequentially, skips numbers/inputs/badges on isContext rows, and renders item.prompt + itemPrompt translations', async () => {
    const book2Volume = await loadVolumeDefinition('korean-general/book-2')

    const doc = book2Doc([
      {
        blockId: 'b2-fill-mixed',
        kind: 'exercise-fill',
        exerciseVersion: 1,
        payload: {
          layout: 'sentences',
          items: [
            {
              itemId: 'ctx-1',
              isContext: true,
              speaker: '가',
              segments: [{ kind: 'text', text: '안녕하세요? __처음__ 뵙겠습니다.' }],
            },
            {
              itemId: 'q-1',
              speaker: '나',
              prompt: '알맞은 **인사말**을 쓰세요.',
              segments: [
                { kind: 'text', text: '네, ' },
                { kind: 'blank', blankId: 'q-1-b1', acceptedAnswers: ['반갑습니다'] },
                { kind: 'text', text: '.' },
              ],
            },
            {
              itemId: 'ctx-2',
              isContext: true,
              speaker: '가',
              segments: [{ kind: 'text', text: '어디에서 왔어요?' }],
            },
            {
              itemId: 'q-2',
              speaker: '나',
              segments: [
                { kind: 'blank', blankId: 'q-2-b1', acceptedAnswers: ['베트남'] },
                { kind: 'text', text: '에서 왔어요.' },
              ],
            },
            {
              itemId: 'q-3',
              promptBefore: '저는 대학생',
              promptAfter: '.',
              acceptedAnswers: ['이에요'],
            },
          ],
        },
      },
    ])

    const host = makeHost({
      answers: {
        'b2-fill-mixed:q-1-b1': { value: { kind: 'text', value: '반갑습니다' }, exerciseVersion: 1, checked: true },
        'b2-fill-mixed:q-2-b1': { value: { kind: 'text', value: '한국' }, exerciseVersion: 1, checked: true },
      },
      translations: {
        [translationKey.itemPrompt('b2-fill-mixed', 'q-1')]: 'Hãy điền **lời chào** phù hợp.',
        [translationKey.itemPrompt('b2-fill-mixed', 'q-2')]: 'Điền tên __quốc gia__.',
      },
    })

    const { container } = render(
      <EbookChapterRenderer document={doc} host={host} volume={book2Volume} mode="crafted" />,
    )

    const contextRows = container.querySelectorAll('[data-fill-context="true"]')
    expect(contextRows).toHaveLength(2)
    expect(contextRows[0]?.querySelector('input')).toBeNull()
    expect(contextRows[0]?.querySelector('[data-grade-badge]')).toBeNull()
    expect(contextRows[0]?.querySelector('u.eb-text-underline')?.textContent).toBe('처음')
    expect(contextRows[0]?.textContent).not.toContain('(1)')
    expect(contextRows[1]?.querySelector('input')).toBeNull()
    expect(contextRows[1]?.querySelector('[data-grade-badge]')).toBeNull()
    expect(contextRows[1]?.textContent).not.toContain('(2)')

    const numberedRows = container.querySelectorAll('[data-numbered-row]')
    expect(numberedRows).toHaveLength(3)
    expect(numberedRows[0]?.firstElementChild?.textContent).toBe('(1)')
    expect(numberedRows[1]?.firstElementChild?.textContent).toBe('(2)')
    expect(numberedRows[2]?.firstElementChild?.textContent).toBe('(3)')

    const promptQ1 = container.querySelector('[data-fill-item-prompt="q-1"]')
    expect(promptQ1?.textContent).toContain('알맞은 인사말을 쓰세요.')
    expect(promptQ1?.textContent).toContain('Hãy điền lời chào phù hợp.')
    expect(promptQ1?.querySelectorAll('strong.eb-text-bold')).toHaveLength(2)

    const promptQ2 = container.querySelector('[data-fill-item-prompt="q-2"]')
    expect(promptQ2?.textContent).toContain('Điền tên quốc gia.')
    expect(promptQ2?.querySelector('u.eb-text-underline')?.textContent).toBe('quốc gia')

    const inputs = container.querySelectorAll('input')
    expect(inputs).toHaveLength(3)
    expect(inputs[0]?.getAttribute('aria-label')).toContain('#1')
    expect(inputs[1]?.getAttribute('aria-label')).toContain('#2')
    expect(inputs[2]?.getAttribute('aria-label')).toContain('#3')

    expect(contextRows[0]?.querySelector('[data-fill-context-spacer]')).not.toBeNull()
    expect(contextRows[0]?.querySelector('strong.eb-accent-ink')?.className).toContain('font-bold')
    expect(numberedRows[0]?.querySelector('strong.eb-accent-ink')?.className).toContain('font-bold')
    expect(container.querySelector('.pl-9')).toBeNull()
  })

  it('hides itemPrompt translation when showTranslation is false and uses empty alt for speakerless context images', async () => {
    const book2Volume = await loadVolumeDefinition('korean-general/book-2')
    const doc = book2Doc([
      {
        blockId: 'b2-fill-hide',
        kind: 'exercise-fill',
        exerciseVersion: 1,
        payload: {
          layout: 'sentences',
          items: [
            {
              itemId: 'ctx-img',
              isContext: true,
              assetId: 'asset-ctx',
              segments: [{ kind: 'text', text: '보기 문장입니다.' }],
            },
            {
              itemId: 'q-trans-only',
              speaker: '나',
              promptBefore: '',
              acceptedAnswers: ['네'],
            },
          ],
        },
      },
    ])
    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({
          showTranslation: false,
          resolveMediaUrl: (assetId) => (assetId === 'asset-ctx' ? 'https://cdn.example/ctx.png' : null),
          translations: {
            [translationKey.itemPrompt('b2-fill-hide', 'q-trans-only')]: 'Gợi ý cần ẩn khi tắt dịch.',
          },
        })}
        volume={book2Volume}
        mode="crafted"
      />,
    )
    expect(container.querySelector('[data-fill-item-prompt="q-trans-only"]')).toBeNull()
    expect(container.textContent).not.toContain('Gợi ý cần ẩn khi tắt dịch.')
    const ctxImg = container.querySelector('[data-fill-context="true"] img')
    expect(ctxImg).not.toBeNull()
    expect(ctxImg?.getAttribute('alt')).toBe('')
    expect(container.querySelector('[data-numbered-row] strong.eb-accent-ink')?.className).toContain('text-base')
  })

  it('renders dialogue-layout exercise-fill with isContext turns aligned cleanly and sequential blank aria labels', async () => {
    const book2Volume = await loadVolumeDefinition('korean-general/book-2')

    const doc = book2Doc([
      {
        blockId: 'b2-fill-dlg',
        kind: 'exercise-fill',
        exerciseVersion: 1,
        payload: {
          layout: 'dialogue',
          items: [
            {
              itemId: 'dlg-ctx-1',
              isContext: true,
              speaker: '가',
              segments: [{ kind: 'text', text: '주말에 **무엇**을 했어요?' }],
            },
            {
              itemId: 'dlg-q-1',
              speaker: '나',
              prompt: '과거형으로 쓰세요.',
              segments: [
                { kind: 'text', text: '친구하고 영화를 ' },
                { kind: 'blank', blankId: 'dlg-q-1-b1', acceptedAnswers: ['봤어요'] },
                { kind: 'text', text: '.' },
              ],
            },
            {
              itemId: 'dlg-ctx-2',
              isContext: true,
              speaker: '가',
              segments: [{ kind: 'text', text: '재미있었어요?' }],
            },
            {
              itemId: 'dlg-q-2',
              speaker: '나',
              segments: [
                { kind: 'text', text: '네, 아주 ' },
                { kind: 'blank', blankId: 'dlg-q-2-b1', acceptedAnswers: ['재미있었어요'] },
                { kind: 'text', text: '.' },
              ],
            },
          ],
        },
      },
    ])

    const host = makeHost({
      translations: {
        [translationKey.itemPrompt('b2-fill-dlg', 'dlg-q-1')]: 'Chia ở thì quá khứ.',
      },
    })

    const { container } = render(
      <EbookChapterRenderer document={doc} host={host} volume={book2Volume} mode="crafted" />,
    )

    expect(container.querySelector('[data-fill-dialogue-grid]')).not.toBeNull()
    const contextRows = container.querySelectorAll('[data-fill-context="true"]')
    expect(contextRows).toHaveLength(2)
    expect(contextRows[0]?.querySelector('input')).toBeNull()
    expect(contextRows[0]?.querySelector('strong.eb-text-bold')?.textContent).toBe('무엇')
    expect(contextRows[1]?.querySelector('input')).toBeNull()

    const promptEl = container.querySelector('[data-fill-item-prompt="dlg-q-1"]')
    expect(promptEl?.textContent).toContain('과거형으로 쓰세요.')
    expect(promptEl?.textContent).toContain('Chia ở thì quá khứ.')

    const inputs = container.querySelectorAll('input')
    expect(inputs).toHaveLength(2)
    expect(inputs[0]?.getAttribute('aria-label')).toContain('#1')
    expect(inputs[1]?.getAttribute('aria-label')).toContain('#2')
  })
})

describe('Book 2 UI Kit: artifact-card 7 variants (default, memo, letter, sms, ticket, notice, profile-form)', () => {
  it('renders all 7 artifact-card variants with distinct data-artifact-variant attributes and accessible realia markup', async () => {
    const book2Volume = await loadVolumeDefinition('korean-general/book-2')

    const variants = ['default', 'memo', 'letter', 'sms', 'ticket', 'notice', 'profile-form'] as const
    const blocks: EbookBlock[] = variants.map((variant) => ({
      blockId: `b2-art-${variant}`,
      kind: 'artifact-card',
      payload: {
        variant,
        title: `Title ${variant}`,
        avatarAssetId: `avatar-${variant}`,
        fields: [
          { fieldId: `f-${variant}-1`, label: '항목', value: `값 ${variant}` },
          { fieldId: `f-${variant}-2`, label: '시간', value: '오후 2시' },
        ],
        lines: [
          { lineId: `l-${variant}-1`, text: `**핵심** 안내 __내용__ (${variant}).\n둘째 줄.` },
        ],
      },
    }))

    const translations: Record<string, string> = {}
    for (const variant of variants) {
      translations[translationKey.line(`l-${variant}-1`)] = `Translated ${variant}`
    }

    const doc = book2Doc(blocks, 'tertiary')
    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({
          translations,
          resolveMediaUrl: (assetId) => `https://cdn.example/${assetId}.png`,
        })}
        volume={book2Volume}
        mode="crafted"
      />,
    )

    for (const variant of variants) {
      const card = container.querySelector(`article[data-artifact-variant="${variant}"]`)
      expect(card, `missing article for variant ${variant}`).not.toBeNull()
      expect(card?.querySelector('h3')?.textContent).toBe(`Title ${variant}`)
      expect(card?.querySelector('dl')).not.toBeNull()
      expect(card?.querySelectorAll('dt')).toHaveLength(2)
      expect(card?.querySelectorAll('dd')).toHaveLength(2)
      expect(card?.textContent).toContain(`값 ${variant}`)
    }

    const smsCard = container.querySelector('[data-artifact-variant="sms"]')!
    expect(smsCard.className).toContain('eb-artifact-sms')
    expect(smsCard.querySelector('.eb-artifact-sms-header')).not.toBeNull()
    expect(smsCard.querySelector('.eb-artifact-sms-header img')?.getAttribute('alt')).toBe('')
    expect(smsCard.querySelector('dl > div')?.className).toContain('flex-wrap')
    expect(smsCard.querySelector('.eb-artifact-sms-bubble')).not.toBeNull()
    expect(smsCard.querySelector('strong.eb-text-bold')?.textContent).toBe('핵심')
    expect(smsCard.querySelector('u.eb-text-underline')?.textContent).toBe('내용')
    expect(smsCard.textContent).toContain('Translated sms')

    const ticketCard = container.querySelector('[data-artifact-variant="ticket"]')!
    expect(ticketCard.className).toContain('eb-artifact-ticket')
    expect(ticketCard.querySelector('.eb-artifact-ticket-header')).not.toBeNull()
    expect(ticketCard.querySelector('.eb-artifact-ticket-header img')?.getAttribute('alt')).toBe('')
    expect(ticketCard.querySelectorAll('.eb-artifact-ticket-field')).toHaveLength(2)
    expect(ticketCard.querySelector('.eb-artifact-ticket-tear')?.className).toContain('mx-0')
    expect(ticketCard.querySelector('.eb-artifact-ticket-stub')).not.toBeNull()
    expect(ticketCard.textContent).toContain('Translated ticket')

    const noticeCard = container.querySelector('[data-artifact-variant="notice"]')!
    expect(noticeCard.className).toContain('eb-artifact-notice')
    expect(noticeCard.querySelector('.eb-artifact-notice-bar')).not.toBeNull()
    expect(noticeCard.querySelector('.eb-artifact-notice-header img')?.getAttribute('alt')).toBe('')
    expect(noticeCard.querySelector('.eb-artifact-notice-mark')?.getAttribute('aria-hidden')).toBe('true')
    expect(noticeCard.querySelector('.eb-artifact-notice-bullet')?.className).toContain('mt-[0.55em]')
    expect(noticeCard.querySelectorAll('ul li')).toHaveLength(1)
    expect(noticeCard.textContent).toContain('Translated notice')

    const formCard = container.querySelector('[data-artifact-variant="profile-form"]')!
    expect(formCard.className).toContain('eb-artifact-form')
    expect(formCard.querySelector('.eb-artifact-form-header')).not.toBeNull()
    expect(formCard.querySelector('.eb-artifact-form-header img')?.getAttribute('alt')).toBe('')
    expect(formCard.querySelector('dl')?.className).toContain('divide-y')
    expect(formCard.textContent).toContain('Translated profile-form')

    const memoCard = container.querySelector('[data-artifact-variant="memo"]')!
    expect(memoCard.className).toContain('eb-artifact-memo')

    const letterCard = container.querySelector('[data-artifact-variant="letter"]')!
    expect(letterCard.className).toContain('eb-artifact-letter')
  })
})
