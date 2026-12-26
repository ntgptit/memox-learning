import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SEJONG_1_PROBE_DOCUMENT } from '../fixtures/sejong-1-probe.ts'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { SEJONG_LAYOUT_DOCUMENT, SEJONG_LAYOUT_WRONG_ANSWERS } from './layout/sejong-layout-document.ts'
import { SEJONG_CUT_ITEMS_ANSWERS, SEJONG_CUT_ITEMS_PAGES } from './layout/sejong-layout-wave3-pages.ts'

afterEach(cleanup)

const STYLES = join(dirname(fileURLToPath(import.meta.url)), '../src/series/sejong/styles')
const SCOPE = '[data-ebook-root][data-book^="sejong/"] '
const PICTURE = 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E'

const hostWith = (answers: EbookRuntimeHost['answers']): EbookRuntimeHost => ({
  sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
  t: (key) => key,
  controls: { Button: () => null, Input: () => null, Textarea: () => null },
  resolveMediaUrl: () => PICTURE,
  answers,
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
})

const PICTURE_AND_BLANK = ':has([data-media-slot]):has(input[data-ebook-blank])'
const BADGE_LINE_BEFORE = '[data-exercise-set] [data-sj-fill-bank-below="true"] .sj-single-blank-wrap .flex:has(> [data-grade-badge])'
const BADGE_LINE = '[data-exercise-set] [data-sj-fill-bank-below="true"] .sj-single-blank-wrap [data-item-line]:has(> [data-grade-badge])'
const TWO_CHOICES = ':has(.eb-choice-btn):not(:has(> .eb-choice-btn))'
const CUT = '[data-exercise-set] .sj-fill-bank-chips-wrap[data-fill-columns="2"] .sj-single-blank-wrap[data-sj-cut="true"] '

/**
 * What the Sejong stylesheets said with a utility class of Core's markup, and the hook of Core they say it with now. `drawn` is
 * false for the one path no page of the three documents draws.
 */
const PATHS: readonly { readonly before: string; readonly hook: string; readonly drawn?: false }[] = [
  { before: `.sj-ft-single [data-numbered-row] .flex${PICTURE_AND_BLANK}`, hook: `.sj-ft-single [data-numbered-row] :is([data-row-body], [data-item-line])${PICTURE_AND_BLANK}` },
  { before: `.sj-pa-item [data-numbered-row] .flex${PICTURE_AND_BLANK}`, hook: `.sj-pa-item [data-numbered-row] :is([data-row-body], [data-item-line])${PICTURE_AND_BLANK}` },
  { before: BADGE_LINE_BEFORE, hook: BADGE_LINE },
  { before: `${BADGE_LINE_BEFORE} :has(> input[data-ebook-blank])`, hook: `${BADGE_LINE} :has(> input[data-ebook-blank])` },
  { before: `${BADGE_LINE_BEFORE} [data-grade-badge]`, hook: `${BADGE_LINE} [data-grade-badge]` },
  {
    before: `[data-block-kind="exercise-choice"][data-appearance="sj-ox"] [data-choice-layout="binary-compact"] [data-numbered-row] .flex > .flex${TWO_CHOICES}`,
    hook: `[data-block-kind="exercise-choice"][data-appearance="sj-ox"] [data-choice-layout="binary-compact"] [data-numbered-row] [data-row-body] > [data-choice-body]${TWO_CHOICES}`,
  },
  {
    before: `[data-exercise-part] [data-choice-layout="binary-compact"] [data-numbered-row] .flex > .flex${TWO_CHOICES}`,
    hook: `[data-exercise-part] [data-choice-layout="binary-compact"] [data-numbered-row] [data-row-body] > [data-choice-body]${TWO_CHOICES}`,
  },
  { before: '[data-vocab-kind="glossary-box"] .grid', hook: '[data-vocab-kind="glossary-box"] [data-vocab-cells]' },
  { before: '[data-sj-glossary-rows="3"] [data-vocab-kind="glossary-box"] .grid', hook: '[data-sj-glossary-rows="3"] [data-vocab-kind="glossary-box"] [data-vocab-cells]' },
  {
    before: '[data-appearance="sj-ox-cards"] [data-numbered-row] .flex:has([data-media-slot])',
    hook: '[data-appearance="sj-ox-cards"] [data-numbered-row] :is([data-row-body], [data-choice-body], [data-choice-stem], [data-item-line]):has([data-media-slot])',
  },
  {
    before: '[data-fill-layout="dialogue"] .flex:has(> [data-media-slot]):has(> [data-fill-lines])',
    hook: '[data-fill-layout="dialogue"] :is([data-item-line], [data-media-row]):has(> [data-media-slot]):has(> [data-fill-lines])',
  },
  {
    before: '[data-fill-layout="dialogue"] .flex:has(> [data-media-slot]):has(> [data-fill-lines]) [data-sj-item-number]',
    hook: '[data-fill-layout="dialogue"] :is([data-item-line], [data-media-row]):has(> [data-media-slot]):has(> [data-fill-lines]) [data-sj-item-number]',
    drawn: false,
  },
  { before: '[data-fill-layout="dialogue"] .flex:has(> [data-media-slot]) [data-fill-lines]', hook: '[data-fill-layout="dialogue"] :is([data-item-line], [data-media-row]):has(> [data-media-slot]) [data-fill-lines]' },
  { before: `${CUT}.flex${PICTURE_AND_BLANK}`, hook: `${CUT}:is([data-numbered-row], [data-row-body], [data-item-line])${PICTURE_AND_BLANK}` },
  { before: '[data-block-kind="vocab-grid"][data-appearance="sj-vocab-words"] .grid', hook: '[data-block-kind="vocab-grid"][data-appearance="sj-vocab-words"] [data-vocab-cells]' },
  { before: '[data-block-kind="vocab-grid"][data-appearance="sj-number-tiles"] .grid', hook: '[data-block-kind="vocab-grid"][data-appearance="sj-number-tiles"] [data-vocab-cells]' },
]

async function renderSejong(): Promise<HTMLElement[]> {
  const volume = await loadVolumeDefinition('sejong/1')
  const documents: readonly [EbookChapterDocument, EbookRuntimeHost['answers']][] = [
    [SEJONG_LAYOUT_DOCUMENT, SEJONG_LAYOUT_WRONG_ANSWERS],
    [SEJONG_1_PROBE_DOCUMENT, {}],
    [{ ...SEJONG_LAYOUT_DOCUMENT, pages: SEJONG_CUT_ITEMS_PAGES }, SEJONG_CUT_ITEMS_ANSWERS],
  ]
  return documents.map(([document, answers]) => render(<EbookChapterRenderer document={{ ...document, templateKey: 'sejong/1' }} host={hostWith(answers)} volume={volume} mode="crafted" activePageId={null} />).container)
}

describe('the parts of Core blocks the Sejong stylesheets hold on to', () => {
  it('picks, through a hook of Core, the very elements each stylesheet picked through a utility class', async () => {
    const roots = await renderSejong()
    const pick = (selector: string): Element[] => roots.flatMap((root) => [...root.querySelectorAll(SCOPE + selector)])
    for (const { before, hook, drawn } of PATHS) {
      const picked = pick(hook)
      expect(picked, hook).toEqual(pick(before))
      if (drawn !== false) expect(picked.length, `${hook} is drawn`).toBeGreaterThan(0)
    }
  })

  it('is what the stylesheets say: every hook path stands in one of them, and none picks by a utility class', () => {
    const css = readdirSync(STYLES).filter((name) => name.endsWith('.css')).map((name) => readFileSync(join(STYLES, name), 'utf8').replace(/\s+/g, ' ')).join('\n')
    for (const { hook } of PATHS) expect(css.includes(`${SCOPE}${hook}`), hook).toBe(true)
    expect(css.match(/\.(?:flex|grid)(?![\w-])/g) ?? []).toEqual([])
  })
})
