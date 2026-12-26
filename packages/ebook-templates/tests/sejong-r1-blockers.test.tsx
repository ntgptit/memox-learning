// @vitest-environment jsdom
import { act, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookAnswerState,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import { translationKey, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

function StatefulEbookHarness({
  doc,
  volume,
  showTranslation = true,
  translations = {},
}: {
  doc: EbookChapterDocument
  volume: Awaited<ReturnType<typeof loadVolumeDefinition>>
  showTranslation?: boolean
  translations?: Record<string, string>
}): ReactNode {
  const [answers, setAnswers] = useState<Record<string, EbookAnswerState>>({})
  const host: EbookRuntimeHost = {
    sessionContext: { ebookId: 'sejong-1', chapterId: 'r1-test', revisionId: 'rev-1' },
    sourceLang: 'ko',
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button', dataAction }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel} data-action={dataAction}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel, disabled }) => (
        <input value={value} aria-label={ariaLabel} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      ),
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: (id) => `https://example.test/art/${id}.png`,
    answers,
    onAnswerChange: (ref, value) => {
      const key = `${ref.blockId}:${ref.itemId}`
      setAnswers((prev) => ({
        ...prev,
        [key]: { value, exerciseVersion: ref.exerciseVersion, checked: false },
      }))
    },
    onCheckBlock: (blockRef) => {
      const prefix = `${blockRef.blockId}:`
      setAnswers((prev) => {
        const next: Record<string, EbookAnswerState> = { ...prev }
        for (const [k, v] of Object.entries(prev)) {
          if (k.startsWith(prefix)) next[k] = { ...v, checked: true }
        }
        return next
      })
    },
    onRequestResetBlock: (blockRef) => {
      const prefix = `${blockRef.blockId}:`
      setAnswers((prev) => {
        const next: Record<string, EbookAnswerState> = {}
        for (const [k, v] of Object.entries(prev)) {
          if (!k.startsWith(prefix)) next[k] = v
        }
        return next
      })
    },
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation,
    translationLang: 'vi',
    translations,
  }
  return <EbookChapterRenderer document={doc} host={host} volume={volume} mode="crafted" />
}

describe('Opus Round 1 BLOCKERs 1-4: order badges, order-slots badges/a11y, review & match translations', () => {
  it('BLOCKER 1: sj-order-words and sj-order-pictures show per-item grade badges after Check and clear on Reset', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'ord-p', pageOrder: 1, pageLabel: '10', side: 'left', pageKind: 'practice',
        blocks: [
          {
            blockId: 'ow-blk', kind: 'exercise-order', appearance: 'sj-order-words', exerciseVersion: 1,
            payload: {
              prompt: '1. 알맞게 쓰세요.',
              items: [
                {
                  itemId: 'ow-1',
                  tokens: [
                    { optionId: 'a1', text: '책을' },
                    { optionId: 'a2', text: '읽어요' },
                    { optionId: 'a3', text: '집에서' },
                  ],
                  correctOrders: [['a3', 'a1', 'a2']],
                },
                {
                  itemId: 'ow-2',
                  tokens: [
                    { optionId: 'b1', text: '차' },
                    { optionId: 'b2', text: '마셔요' },
                    { optionId: 'b3', text: '오늘' },
                  ],
                  correctOrders: [['b3', 'b1', 'b2']],
                },
              ],
            },
          },
          {
            blockId: 'op-blk', kind: 'exercise-order', appearance: 'sj-order-pictures', exerciseVersion: 1,
            payload: {
              prompt: '2. 순서를 고르세요.',
              items: [
                {
                  itemId: 'op-1',
                  tokens: [
                    { optionId: 'p1', text: '①', assetId: 'pic-a' },
                    { optionId: 'p2', text: '②', assetId: 'pic-b' },
                    { optionId: 'p3', text: '③', assetId: 'pic-c' },
                  ],
                  correctOrders: [['p1', 'p2', 'p3']],
                },
              ],
            },
          },
        ],
      }],
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => { root.render(<StatefulEbookHarness doc={doc} volume={volume} />) })

    const owRows = container.querySelectorAll<HTMLElement>('.sj-ow-row')
    expect(owRows.length).toBe(2)
    expect(container.querySelector('[data-sj-order-section="true"]')).not.toBeNull()

    const clickChip = async (row: HTMLElement, text: string) => {
      await act(async () => {
        const btn = Array.from(row.querySelectorAll<HTMLButtonElement>('.sj-ow-chip')).find((b) => b.textContent?.trim() === text)
        expect(btn).toBeDefined()
        btn!.click()
      })
    }
    await clickChip(owRows[0]!, '집에서')
    await clickChip(owRows[0]!, '책을')
    await clickChip(owRows[0]!, '읽어요')
    await clickChip(owRows[1]!, '마셔요')
    await clickChip(owRows[1]!, '차')
    await clickChip(owRows[1]!, '오늘')

    const owDec = container.querySelector<HTMLElement>('[data-sj-order-decorated="words"]')!
    const owCheckBtn = owDec.querySelector<HTMLButtonElement>('[data-exercise-footer] button[data-action="check"]')
      ?? Array.from(owDec.querySelectorAll<HTMLButtonElement>('[data-exercise-footer] button')).find((b) => b.textContent?.trim() === 'Check')
    expect(owCheckBtn).toBeDefined()
    await act(async () => { owCheckBtn!.click() })

    expect(owRows[0]!.querySelector('[data-grade-badge="correct"]')).not.toBeNull()
    expect(owRows[1]!.querySelector('[data-grade-badge="incorrect"]')).not.toBeNull()

    const owResetBtn = Array.from(owDec.querySelectorAll<HTMLButtonElement>('[data-exercise-footer] button')).find((b) => b.textContent?.trim() === 'Reset')
    expect(owResetBtn).toBeDefined()
    await act(async () => { owResetBtn!.click() })
    const owConfirmBtn = Array.from(owDec.querySelectorAll<HTMLButtonElement>('[data-exercise-footer] button')).find((b) => b.textContent?.trim() === 'Clear')
    if (owConfirmBtn) await act(async () => { owConfirmBtn.click() })

    expect(owRows[0]!.querySelector('[data-grade-badge]')).toBeNull()
    expect(owRows[1]!.querySelector('[data-grade-badge]')).toBeNull()

    const opDec = container.querySelector<HTMLElement>('[data-sj-order-decorated="pictures"]')!
    for (const idx of [0, 1, 2]) {
      await act(async () => { opDec.querySelectorAll<HTMLButtonElement>('.sj-op-pic-btn')[idx]!.click() })
    }
    const opCheckBtn = Array.from(opDec.querySelectorAll<HTMLButtonElement>('[data-exercise-footer] button')).find((b) => b.textContent?.trim() === 'Check')
    await act(async () => { opCheckBtn!.click() })
    expect(opDec.querySelector('.sj-op-ui [data-grade-badge="correct"]')).not.toBeNull()

    await act(async () => { root.unmount() })
    container.remove()
  })

  it('BLOCKER 2: SejongOrderSlotsWrap names empty and filled slot buttons and renders per-slot grade badges', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'os-p', pageOrder: 1, pageLabel: '11', side: 'right', pageKind: 'listening',
        blocks: [
          {
            blockId: 'os-pics', kind: 'illustration-gallery', appearance: 'sj-order-gallery',
            payload: {
              columns: 3,
              items: [
                { itemId: 'gi1', assetId: 'g1', alt: '그림 1', caption: '①' },
                { itemId: 'gi2', assetId: 'g2', alt: '그림 2', caption: '②' },
                { itemId: 'gi3', assetId: 'g3', alt: '그림 3', caption: '③' },
              ],
            },
          },
          {
            blockId: 'os-set', kind: 'exercise-set', exerciseVersion: 1,
            payload: {
              prompt: '1. 순서대로 고르세요.',
              parts: [{
                partId: 'order', kind: 'exercise-fill',
                payload: {
                  materialBlockIds: ['os-pics'],
                  items: [{
                    itemId: 'os-i1',
                    segments: [
                      { kind: 'choice', choiceId: 'os-c1', options: [{ optionId: 'o1', label: '①' }, { optionId: 'o2', label: '②' }], correctOptionId: 'o1' },
                      { kind: 'text', text: ' → ' },
                      { kind: 'choice', choiceId: 'os-c2', options: [{ optionId: 'o1', label: '①' }, { optionId: 'o2', label: '②' }], correctOptionId: 'o2' },
                    ],
                  }],
                },
              }],
            },
          },
        ],
      }],
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => { root.render(<StatefulEbookHarness doc={doc} volume={volume} />) })

    const slotBtns = container.querySelectorAll<HTMLButtonElement>('.sj-os-slot-btn')
    expect(slotBtns.length).toBe(2)
    expect(slotBtns[0]!.getAttribute('aria-label')?.trim().length).toBeGreaterThan(0)
    expect(slotBtns[1]!.getAttribute('aria-label')?.trim().length).toBeGreaterThan(0)

    await act(async () => { slotBtns[0]!.click() })
    const opt0 = container.querySelectorAll<HTMLButtonElement>('.sj-os-opt-btn')[0]!
    await act(async () => { opt0.click() })
    expect(container.querySelectorAll<HTMLButtonElement>('.sj-os-slot-btn')[0]!.getAttribute('aria-label')).toContain('①')

    await act(async () => { container.querySelectorAll<HTMLButtonElement>('.sj-os-slot-btn')[1]!.click() })
    const opt1Wrong = container.querySelectorAll<HTMLButtonElement>('.sj-os-opt-btn')[0]!
    await act(async () => { opt1Wrong.click() })
    expect(container.querySelectorAll<HTMLButtonElement>('.sj-os-slot-btn')[1]!.getAttribute('aria-label')).toContain('①')

    const checkBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-exercise-footer] button')).find((b) => b.textContent?.trim() === 'Check')
    await act(async () => { checkBtn!.click() })

    const cells = container.querySelectorAll<HTMLElement>('.sj-os-slot-cell')
    expect(cells[0]!.querySelector('[data-grade-badge="correct"]')).not.toBeNull()
    expect(cells[1]!.querySelector('[data-grade-badge="incorrect"]')).not.toBeNull()

    const resetBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-exercise-footer] button')).find((b) => b.textContent?.trim() === 'Reset')
    expect(resetBtn).toBeDefined()
    await act(async () => { resetBtn!.click() })
    const confirmBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-exercise-footer] button')).find((b) => b.textContent?.trim() === 'Clear')
    if (confirmBtn) await act(async () => { confirmBtn.click() })
    expect(container.querySelector('.sj-os-slot-cell [data-grade-badge]')).toBeNull()

    await act(async () => { root.unmount() })
    container.remove()
  })

  it('BLOCKER 3: review-sheet itemPrompt translation renders when showTranslation is on and hides when off', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'rev-p', pageOrder: 1, pageLabel: '12', side: 'left', pageKind: 'review',
        blocks: [{
          blockId: 'rev-b1', kind: 'exercise-choice', exerciseVersion: 1,
          frame: { frameId: 'rev-f', kind: 'sj-review-sheet', column: 1 },
          payload: {
            prompt: '[1~2] 알맞은 것을 고르세요.',
            items: [{
              itemId: 'rev-q1', sourceLabel: '1',
              prompt: '가: 어디에 가요?\n나: ___에 가요.',
              options: [{ optionId: 'r1', label: '① 학교' }, { optionId: 'r2', label: '② 집' }],
              correctOptionIds: ['r1'],
            }],
          },
        }],
      }],
    }
    const translations = {
      [translationKey.itemPrompt('rev-b1', 'rev-q1')]: 'A: Bạn đi đâu? B: Tôi đi đến ___.',
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => { root.render(<StatefulEbookHarness doc={doc} volume={volume} showTranslation={true} translations={translations} />) })

    const gloss = container.querySelector<HTMLElement>('.sj-review-item-gloss')
    expect(gloss).not.toBeNull()
    expect(gloss?.getAttribute('lang')).toBe('vi')
    expect(gloss?.textContent).toContain('Bạn đi đâu?')

    await act(async () => { root.render(<StatefulEbookHarness doc={doc} volume={volume} showTranslation={false} translations={translations} />) })
    expect(container.querySelector('.sj-review-item-gloss')).toBeNull()

    await act(async () => { root.unmount() })
    container.remove()
  })

  it('BLOCKER 4: match left.itemId translations render when on, hide when off, and suppress repeated labels', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'mat-p', pageOrder: 1, pageLabel: '13', side: 'left', pageKind: 'practice',
        blocks: [{
          blockId: 'mat-b1', kind: 'exercise-match', exerciseVersion: 1,
          payload: {
            prompt: '1. 연결하세요.',
            leftItems: [
              { itemId: 'ml-1', sourceLabel: '1)', label: '어제 ___을 먹었어요.' },
              { itemId: 'ml-2', sourceLabel: '2)', label: '같은 문구' },
              { itemId: 'ml-3', sourceLabel: '3)', label: '같은 문구' },
            ],
            rightOptions: [
              { optionId: 'mr-1', label: '① 밥' },
              { optionId: 'mr-2', label: '② 국' },
              { optionId: 'mr-3', label: '③ 물' },
            ],
            pairs: [
              { itemId: 'ml-1', optionId: 'mr-1' },
              { itemId: 'ml-2', optionId: 'mr-2' },
              { itemId: 'ml-3', optionId: 'mr-3' },
            ],
          },
        }],
      }],
    }
    const translations = {
      [translationKey.item('ml-1')]: 'Hôm qua tôi đã ăn ___.',
      [translationKey.item('ml-2')]: 'Cụm lặp lại',
      [translationKey.item('ml-3')]: 'Cụm lặp lại',
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => { root.render(<StatefulEbookHarness doc={doc} volume={volume} showTranslation={true} translations={translations} />) })

    const glosses = container.querySelectorAll<HTMLElement>('.sj-match-gloss')
    expect(glosses.length).toBe(1)
    expect(glosses[0]?.getAttribute('lang')).toBe('vi')
    expect(glosses[0]?.textContent).toContain('Hôm qua tôi đã ăn')

    await act(async () => { root.render(<StatefulEbookHarness doc={doc} volume={volume} showTranslation={false} translations={translations} />) })
    expect(container.querySelectorAll('.sj-match-gloss').length).toBe(0)

    await act(async () => { root.unmount() })
    container.remove()
  })

  it('Sonnet BLOCKERs 1-3: itemPictures avoids size-8, sj-map-options overlays 4 pins on stage, sj-body-map pairs 7 labels and lowers neck ring', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'sn-p', pageOrder: 1, pageLabel: '14', side: 'left', pageKind: 'vocab',
        blocks: [
          {
            blockId: 'sn-map', kind: 'exercise-choice', appearance: 'sj-map-options', exerciseVersion: 1,
            payload: {
              prompt: '1. 어디에 있습니까?',
              items: [{
                itemId: 'sn-m1', assetId: 'map-pic', alt: '약도',
                options: [
                  { optionId: 'o1', label: '①' },
                  { optionId: 'o2', label: '②' },
                  { optionId: 'o3', label: '③' },
                  { optionId: 'o4', label: '④' },
                ],
                correctOptionIds: ['o1'],
              }],
            },
          },
          {
            blockId: 'sn-dlg', kind: 'exercise-fill', exerciseVersion: 1,
            payload: {
              prompt: '2. 완성하세요.', layout: 'dialogue',
              items: [{
                itemId: 'sn-d1', sourceLabel: '1)', assetId: 'scene-pic', alt: '그림',
                lines: [{ lineId: 'sn-dl1', segments: [{ kind: 'blank', blankId: 'sn-b1', acceptedAnswers: ['사과'] }] }],
              }],
            },
          },
          { blockId: 'bm-fig', kind: 'illustration', frame: { frameId: 'bm-card', kind: 'sj-topic-card', label: '신체' }, payload: { assetId: 'body-cut', alt: '사람' } },
          {
            blockId: 'bm-words', kind: 'vocab-grid', appearance: 'sj-body-map', frame: { frameId: 'bm-card', kind: 'sj-topic-card', label: '신체' },
            payload: {
              columns: 2,
              entries: [
                { vocabId: 'v-head', term: '머리' },
                { vocabId: 'v-neck', term: '목' },
                { vocabId: 'v-belly', term: '배' },
                { vocabId: 'v-arm', term: '팔' },
                { vocabId: 'v-hand', term: '손' },
                { vocabId: 'v-leg', term: '다리' },
                { vocabId: 'v-foot', term: '발' },
              ],
            },
          },
          { blockId: 'bm-e1', kind: 'example-box', appearance: 'sj-body-map', frame: { frameId: 'bm-card', kind: 'sj-topic-card', label: '신체' }, payload: { lines: [{ lineId: 'l-head', text: '**머리** 예시' }] } },
          { blockId: 'bm-e2', kind: 'example-box', appearance: 'sj-body-map', frame: { frameId: 'bm-card', kind: 'sj-topic-card', label: '신체' }, payload: { lines: [{ lineId: 'l-neck', text: '**목** 예시' }] } },
        ],
      }],
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => { root.render(<StatefulEbookHarness doc={doc} volume={volume} />) })

    const mapImg = container.querySelector<HTMLImageElement>('.sj-map-media img[data-media-slot="map-pic"]')
    expect(mapImg?.className).toContain('eb-item-picture')
    expect(mapImg?.className).not.toContain('size-8')
    expect(container.querySelectorAll('.sj-map-stage .sj-map-pin-slot').length).toBe(4)

    const dlgImg = container.querySelector<HTMLImageElement>('[data-fill-layout="dialogue"] img[data-media-slot="scene-pic"]')
    expect(dlgImg?.className).toContain('eb-item-picture')
    expect(dlgImg?.className).not.toContain('size-8')

    expect(container.querySelectorAll('[data-sj-body-map-grid="true"] .sj-bm-entry').length).toBe(7)
    expect(container.querySelectorAll('[data-sj-body-map-grid="true"] .sj-bm-col-left .sj-bm-entry').length).toBe(3)
    expect(container.querySelectorAll('[data-sj-body-map-grid="true"] .sj-bm-col-right .sj-bm-entry').length).toBe(4)
    expect(container.querySelectorAll('.sj-body-num-tag').length).toBe(7)
    const neckCy = Number(container.querySelector('[data-sj-body-part="neck"] ellipse')?.getAttribute('cy'))
    expect(neckCy).toBeGreaterThanOrEqual(188)

    await act(async () => { root.unmount() })
    container.remove()
  })
})
