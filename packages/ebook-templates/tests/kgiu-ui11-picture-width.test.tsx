import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { computeSelectorSpecificity, parseCssRules } from './architecture-guard-css.ts'

afterEach(cleanup)

const SRC = path.resolve(import.meta.dirname, '../src')
const LEVELS = ['beginner', 'intermediate', 'advanced'] as const
type Level = (typeof LEVELS)[number]
const SIZE_PROPS = new Set(['width', 'max-width', 'max-height'])

function sizeRules(level: Level) {
  const dirs = [`${SRC}/series/korean-grammar-in-use/styles`, `${SRC}/volumes/korean-grammar-in-use/${level}/styles`]
  return dirs
    .flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith('.css')).map((f) => readFileSync(path.join(dir, f), 'utf8')))
    .flatMap((css) => parseCssRules(css))
    .filter((rule) => rule.props.some((p) => SIZE_PROPS.has(p.prop)))
}

function makeHost(withPictures: boolean): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-pw', chapterId: 'ch-pw', revisionId: 'rev-pw' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick }) => <button type="button" onClick={onClick}>{children}</button>,
      Input: ({ value, onChange }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: (id) => (withPictures ? `https://media.example/${id}.webp` : null),
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: false,
    translationLang: 'en',
    translations: {},
  }
}

const exercise = { frameId: 'fx', kind: 'exercise' }
const picture = (blockId: string, extra: Record<string, unknown> = {}, widthPercent: number | null = 50) => ({
  blockId,
  kind: 'illustration',
  blockVersion: 1,
  payload: { assetId: `as-${blockId}`, alt: '그림', ...(widthPercent === null ? {} : { widthPercent }) },
  ...extra,
})
const diagram = (blockId: string, widthPercent = 75) => ({
  blockId,
  kind: 'labeled-diagram',
  blockVersion: 1,
  appearance: 'overlay',
  payload: { assetId: `as-${blockId}`, alt: '그림', widthPercent, hotspots: [{ itemId: `${blockId}-1`, label: '이름', x: 20, y: 20 }] },
})
const fill = (blockId: string, payload: Record<string, unknown>) => ({
  blockId,
  kind: 'exercise-fill',
  blockVersion: 1,
  frame: exercise,
  payload: { prompt: '1. 문장을 완성하세요.', items: [{ itemId: `${blockId}-i`, segments: [{ kind: 'text', text: '저는 ' }, { kind: 'blank', blankId: `${blockId}-b`, accepted: ['가요'] }] }], ...payload },
})
const compare = (column: number) => ({ frame: { frameId: 'fc', kind: 'compare', column } })

const PAGE = [
  picture('plain'),
  diagram('dia'),
  { blockId: 'h1', kind: 'section-heading', blockVersion: 1, appearance: 'column', payload: { title: '하나', level: 3 }, ...compare(1) },
  picture('cell1', compare(1)),
  { blockId: 'h2', kind: 'section-heading', blockVersion: 1, appearance: 'column', payload: { title: '둘', level: 3 }, ...compare(2) },
  picture('cell2', compare(2)),
  picture('loose', { frame: exercise }),
  picture('material', { frame: exercise }),
  fill('fill1', { materialBlockIds: ['material'] }),
]
const IDS = ['plain', 'dia', 'cell1', 'cell2', 'loose', 'material']

async function draw(level: Level, withPictures: boolean, blocks: unknown[] = PAGE) {
  const volume = await loadVolumeDefinition(`korean-grammar-in-use/${level}`)
  const document = {
    schemaVersion: 1,
    templateKey: `korean-grammar-in-use/${level}`,
    pages: [{ pageId: 'p1', pageLabel: '1', blocks }],
  } as unknown as EbookChapterDocument
  return render(<EbookChapterRenderer document={document} host={makeHost(withPictures)} volume={volume!} mode="crafted" />).container
}

/** The elements that decide how wide the reader sees the picture: the picture, and the frame drawn around a diagram. */
function sizedElements(root: Element, id: string): Element[] {
  const block = root.querySelector(`[data-block="${id}"]`)!
  const media = block.querySelector('[data-media-slot]')!
  const frame = media.closest('.kgiu-diagram-frame')
  return frame ? [frame] : [media]
}

function strongestSizeRule(el: Element, rules: ReturnType<typeof sizeRules>): string | undefined {
  const matching = rules.filter((rule) => el.matches(rule.selector))
  const weight = (selector: string) => {
    const [a, b, c] = computeSelectorSpecificity(selector)
    return a * 1e6 + b * 1e3 + c
  }
  return matching.sort((x, y) => weight(y.selector) - weight(x.selector))[0]?.selector
}

describe('UI-11 K43: a picture with widthPercent fills the declared width', () => {
  for (const level of LEVELS) {
    for (const withPictures of [true, false]) {
      it(`${level}, ${withPictures ? 'real picture' : 'placeholder'}: no older cap outranks the field, wherever the picture stands`, async () => {
        const c = await draw(level, withPictures)
        const rules = sizeRules(level)
        for (const id of IDS) {
          expect(c.querySelector(`[data-block="${id}"]`)!.hasAttribute('data-width-percent'), id).toBe(true)
          for (const el of sizedElements(c, id)) expect(strongestSizeRule(el, rules), id).toContain('[data-width-percent]')
        }
      })
    }
  }

  it('leaves pictures without the field under the caps they had', async () => {
    const c = await draw('advanced', true, [picture('bare', { frame: exercise }, null), fill('f', {})])
    const [img] = sizedElements(c, 'bare')
    const rule = strongestSizeRule(img!, sizeRules('advanced'))
    expect(rule).toContain('.kgiu-frame-exercise')
    expect(rule).not.toContain('[data-width-percent]')
  })
})
