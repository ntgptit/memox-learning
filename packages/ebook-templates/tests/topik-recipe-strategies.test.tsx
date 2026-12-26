import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { fallbackReadingKit } from '../src/core/kit/reading/index.tsx'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { listRegisteredVolumes, loadVolumeDefinition } from '../src/volumes/registry.ts'
import { expectPaletteMeetsAa, paletteModes, readVolumePalette } from './support/palette.ts'

afterEach(cleanup)

const BOOK = 'topik/topik-2-recipe'
const seriesStylesDir = join(dirname(fileURLToPath(import.meta.url)), '../src/series/topik/styles')

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls: { Button: () => null, Input: () => null, Textarea: () => null },
    resolveMediaUrl: () => null,
    resolveAudioTrackUrl: () => 'https://example.test/track.mp3',
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: false,
    translations: {},
    ...overrides,
  }
}

describe('Core v2 100% kit adoption & TOPIK II strategies (IMPL-06, IMPL-07)', () => {
  it('registers explicit frozen strategies on 100% of volumes and fallbackReadingKit with zero legacy flags', async () => {
    const kits = [{ name: 'fallbackReadingKit', kit: fallbackReadingKit }]
    for (const manifest of listRegisteredVolumes()) {
      const volume = await loadVolumeDefinition(manifest.templateKey)
      expect(volume, manifest.templateKey).not.toBeNull()
      kits.push({ name: manifest.templateKey, kit: volume!.kit })
    }

    for (const { name, kit } of kits) {
      expect(Object.isFrozen(kit), `${name} frozen`).toBe(true)
      expect(kit.strategies, `${name} strategies`).toBeDefined()
      expect(kit.strategies?.pageLayout.id, `${name} pageLayout`).toBeTruthy()
      expect(kit.strategies?.chart.id, `${name} chart`).toBeTruthy()
      expect(kit.strategies?.question.id, `${name} question`).toBeTruthy()
      expect(kit.strategies?.writeSurface.id, `${name} writeSurface`).toBeTruthy()
      expect(kit.strategies?.audioTrigger.id, `${name} audioTrigger`).toBeTruthy()
      expect('asideColumn' in kit, `${name} no asideColumn`).toBe(false)
      expect('chartStyle' in kit, `${name} no chartStyle`).toBe(false)
    }
  })

  it('supports quaternary (6급) accent in topik/topik-2-recipe passing WCAG AA in light and dark', () => {
    const css = readVolumePalette(BOOK)
    const modes = paletteModes(css, BOOK, ['primary', 'secondary', 'tertiary', 'quaternary'])
    const quatLight = modes.find((m) => m.name === 'light-quaternary')
    expect(quatLight?.tokens['--tr-hanji']).toBe('#d7beb9')
    for (const mode of modes) expectPaletteMeetsAa(mode, { band: '--tr-hanji', subbar: false })
  })

  it('renders wongojiWriteStrategy with 1 real textarea, 20-cell grid, newline-free countChars, and no notebook wrapper', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    expect(volume).not.toBeNull()
    expect(volume!.kit.strategies?.writeSurface.id).toBe('wongoji')
    expect(volume!.kit.strategies?.writeSurface.countChars('가 나\r\n다\n')).toBe(4)

    const onAnswerChange = vi.fn()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      chapterAccent: 'quaternary',
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-w',
          pageOrder: 1,
          pageLabel: '138',
          side: 'left',
          pageKind: 'exercise-page',
          blocks: [
            {
              blockId: 'w-53',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [{ itemId: 'w-53-i1', sourceLabel: '53', prompt: '글을 쓰시오.', minChars: 200, maxChars: 300 }],
              },
            },
            {
              blockId: 'w-51',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'default',
                items: [{ itemId: 'w-51-i1', sourceLabel: '51', prompt: '빈칸에 쓰시오.' }],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({
          onAnswerChange,
          answers: {
            'w-53:w-53-i1': {
              exerciseVersion: 1,
              value: { kind: 'text', value: '가나\n다' },
            },
          },
        })}
        volume={volume}
        mode="crafted"
      />,
    )

    expect(container.querySelector('.eb-notebook-surface')).toBeNull()

    const w53 = container.querySelector('[data-block="w-53"]')!
    const w53Areas = w53.querySelectorAll('textarea')
    expect(w53Areas).toHaveLength(1)
    const grid = w53.querySelector('[data-wongoji-grid]')!
    expect(grid).not.toBeNull()
    const cells = [...grid.querySelectorAll('[data-wongoji-cell]')]
    expect(cells.length).toBeGreaterThanOrEqual(40)
    expect(cells[0]?.textContent).toBe('가')
    expect(cells[1]?.textContent).toBe('나')
    expect(cells[2]?.textContent).toBe('')
    expect(cells[20]?.textContent).toBe('다')

    fireEvent.change(w53Areas[0]!, { target: { value: '가나다' } })
    expect(onAnswerChange).toHaveBeenCalledWith(
      { blockId: 'w-53', itemId: 'w-53-i1', exerciseVersion: 1 },
      { kind: 'text', value: '가나다' },
    )

    const w51 = container.querySelector('[data-block="w-51"]')!
    expect(w51.querySelectorAll('textarea')).toHaveLength(1)
    expect(w51.querySelector('[data-wongoji-grid]')).toBeNull()
  })

  it('renders headphoneAudioStrategy with track number, 44px hit target, playback callback, and transcript fallback', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    expect(volume!.kit.strategies?.audioTrigger.id).toBe('headphone')
    const onPlayAudio = vi.fn()
    const cue = {
      cueId: 'u07-cue-t18',
      label: 'CD1 TRACK 18',
      trackKey: 'cd1-track-18',
      transcriptFallback: '남자: 안녕하세요.',
    }
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-a',
          pageOrder: 1,
          pageLabel: '131',
          side: 'right',
          pageKind: 'exercise-page',
          blocks: [
            {
              blockId: 'c-a',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '[1~2] 잘 듣고 고르십시오.',
                audioCue: cue,
                items: [
                  {
                    itemId: 'i1',
                    sourceLabel: '1',
                    options: [
                      { optionId: 'o1', label: '① 보기 1' },
                      { optionId: 'o2', label: '② 보기 2' },
                    ],
                    correctOptionIds: ['o1'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({ onPlayAudio, audioState: { activeCueId: 'u07-cue-t18', status: 'offline' } })}
        volume={volume}
        mode="crafted"
      />,
    )

    const btn = container.querySelector('button[data-tr-audio="headphone"]') as HTMLButtonElement | null
    expect(btn).not.toBeNull()
    expect(btn!.textContent).toContain('18')
    expect(btn!.className).toContain('min-h-11')
    expect(btn!.className).toContain('min-w-11')
    fireEvent.click(btn!)
    expect(onPlayAudio).toHaveBeenCalledWith(cue)
    expect(container.textContent).toContain('남자: 안녕하세요.')
  })

  it('renders examPaperQuestionStrategy with hanging-indent item, 2x2 visual grid, and outside badge', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    expect(volume!.kit.strategies?.question.id).toBe('exam-paper')
    const chartOption = (title: string) => ({
      chartType: 'bar' as const,
      title,
      categories: [{ categoryId: 'c1', label: 'A' }],
      series: [{ seriesId: 's1', label: 'S', values: [10] }],
    })
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-q',
          pageOrder: 1,
          pageLabel: '131',
          side: 'right',
          pageKind: 'exercise-page',
          blocks: [
            {
              blockId: 'q-1',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '[1~2] 알맞은 그림을 고르십시오. (각 2점)',
                items: [
                  {
                    itemId: 'i1',
                    sourceLabel: '1',
                    options: [
                      { optionId: 'o1', label: '①', chart: chartOption('1') },
                      { optionId: 'o2', label: '②', chart: chartOption('2') },
                      { optionId: 'o3', label: '③', chart: chartOption('3') },
                      { optionId: 'o4', label: '④', chart: chartOption('4') },
                    ],
                    correctOptionIds: ['o1'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />,
    )

    expect(container.querySelector('[data-tr-block-prompt]')).not.toBeNull()
    expect(container.querySelector('[data-tr-exam-item]')).not.toBeNull()
    const grid = container.querySelector('[data-choice-layout="image-grid"]')!
    expect(grid.className).toContain('sm:grid-cols-2')
    const cards = [...container.querySelectorAll('[data-chart-option]')]
    expect(cards).toHaveLength(4)
    for (const card of cards) {
      const badge = card.querySelector('[data-tr-visual-badge]')
      const frame = card.querySelector('[data-tr-visual-frame]')
      expect(badge).not.toBeNull()
      expect(frame).not.toBeNull()
      expect(frame!.contains(badge!)).toBe(false)
    }
  })

  it('suppresses duplicate 해설 pill on consecutive right-col notes while keeping standalone 해설 pill', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-h',
          pageOrder: 1,
          pageLabel: '130',
          side: 'left',
          pageKind: 'exercise-page',
          blocks: [
            { blockId: 'q1', kind: 'reading-passage', payload: { paragraphs: [{ lineId: 'p1', text: '문제 1' }] } },
            { blockId: 'n1', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '해설', body: '정답은 ①번' } },
            { blockId: 'q2', kind: 'reading-passage', payload: { paragraphs: [{ lineId: 'p2', text: '문제 2' }] } },
            { blockId: 'n2', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '해설', body: '정답은 ②번' } },
            { blockId: 'standalone', kind: 'page-note', payload: { tone: 'info', title: '해설', body: '정답은 ③번' } },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />,
    )

    expect(container.querySelector('[data-block="n1"] .tr-haeseol-pill')?.textContent).toBe('해설')
    expect(container.querySelector('[data-block="n2"] .tr-haeseol-pill')).toBeNull()
    expect(container.querySelector('[data-block="n2"] [data-aside-continuation="true"]')).not.toBeNull()
    expect(container.querySelector('[data-block="standalone"] .tr-haeseol-pill')?.textContent).toBe('해설')
  })

  it('renders heading translations outside print ornaments when showTranslation is on', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-t',
          pageOrder: 1,
          pageLabel: '126',
          side: 'left',
          pageKind: 'chapter-opener',
          blocks: [
            { blockId: 'h-ch', kind: 'section-heading', payload: { badge: '7', title: '그래프', level: 1 } },
            { blockId: 'h-lbl', kind: 'section-heading', payload: { title: '읽기 | 황금 레시피', level: 2 } },
            { blockId: 'h-tab', kind: 'section-heading', payload: { title: '예상문제', level: 2 } },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({
          showTranslation: true,
          translations: {
            'block:h-ch': 'Biểu đồ',
            'block:h-lbl': 'Đọc | Công thức vàng',
            'block:h-tab': 'Câu hỏi dự đoán',
          },
        })}
        volume={volume}
        mode="crafted"
      />,
    )

    const opener = container.querySelector('[data-tr-opener]')!
    expect(opener.textContent).not.toContain('Biểu đồ')
    expect(container.querySelector('[data-block="h-ch"] .tr-heading-vi')?.textContent).toBe('Biểu đồ')

    const labelBlock = container.querySelector('[data-block="h-lbl"]')!
    expect(labelBlock.textContent).not.toContain('▶')
    expect(labelBlock.querySelector('.tr-heading-vi')?.textContent).toBe('Đọc | Công thức vàng')

    const tab = container.querySelector('.tr-yesang-tab')!
    expect(tab.textContent).not.toContain('Câu hỏi dự đoán')
    expect(container.querySelector('[data-block="h-tab"] .tr-heading-vi')?.textContent).toBe('Câu hỏi dự đoán')
  })

  it('keeps the series stylesheets free of :has(> div) hacks, orders Be Vietnam Pro first, and drops -webkit-text-stroke', () => {
    const sheets = readdirSync(seriesStylesDir).filter((file) => file.endsWith('.css'))
    expect(sheets).toEqual(expect.arrayContaining(['page.css', 'recipe.css', 'exam.css', 'blocks.css']))
    const css = sheets.map((file) => readFileSync(join(seriesStylesDir, file), 'utf8')).join('\n')
    expect(css).not.toMatch(/:has\(\s*>\s*div/)
    expect(css).not.toContain('-webkit-text-stroke')
    const sansLine = css.split('\n').find((line) => line.includes('--tr-sans:'))
    expect(sansLine).toBeDefined()
    expect(sansLine!.indexOf('Be Vietnam Pro')).toBeGreaterThan(-1)
    expect(sansLine!.indexOf('Be Vietnam Pro')).toBeLessThan(sansLine!.indexOf('Noto Sans KR'))
  })
})
