import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { defineEbookKit } from '../src/core/kit/builder.ts'
import { fallbackReadingCoreKit } from '../src/core/kit/reading/index.tsx'
import { EbookChapterRenderer, type EbookRuntimeHost, type EbookVolumeDefinition } from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { defaultStrategies } from '../src/core/strategies/defaults.tsx'
import type { EbookStrategies } from '../src/core/strategies/contracts.ts'

afterEach(cleanup)

function makeHost(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-ex', chapterId: 'ch-ex', revisionId: 'rev-ex' },
    t: (key, values) => (values ? `${key}:${JSON.stringify(values)}` : key),
    controls: {
      Button: ({ children, onClick, disabled, type = 'button', ariaLabel }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: () => null,
      Textarea: () => null,
    },
    resolveMediaUrl: () => null,
    answers: {
      'w-1:w-i1': { value: { kind: 'text', value: 'ab\ncd' }, checked: false, exerciseVersion: 1 },
    },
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

function makeVolume(overrides: Partial<EbookStrategies>): EbookVolumeDefinition {
  return {
    templateKey: 'test/exercise-strategies',
    templateVersion: 1,
    kitVersion: 1,
    supportedSchemaVersions: [1],
    supportedBlockKinds: ['exercise-choice', 'exercise-write'],
    modes: ['crafted', 'reading'],
    kit: defineEbookKit({
      coreKit: fallbackReadingCoreKit,
      strategies: { ...defaultStrategies, ...overrides },
    }),
  }
}

const DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'test/exercise-strategies',
  direction: 'ltr',
  pages: [
    {
      pageId: 'p-1',
      pageOrder: 1,
      pageLabel: '1',
      side: 'left',
      pageKind: 'exercise-page',
      blocks: [
        {
          blockId: 'c-1',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: '[1~2] 고르십시오.',
            audioCue: { cueId: 'cue-a', assetId: null, trackKey: 'cd1-track-18', label: 'TRACK 18' },
            items: [
              {
                itemId: 'c-i1',
                sourceLabel: '1',
                options: [
                  { optionId: 'o1', label: '① 첫째' },
                  { optionId: 'o2', label: '② 둘째' },
                ],
                correctOptionIds: ['o1'],
              },
            ],
          },
        },
        {
          blockId: 'w-1',
          kind: 'exercise-write',
          exerciseVersion: 1,
          payload: {
            surface: 'notebook',
            items: [{ itemId: 'w-i1', sourceLabel: '53', prompt: '쓰십시오.', cueChips: ['원인'], minChars: 4, maxChars: 10 }],
          },
        },
      ],
    },
  ],
}

describe('Question, WriteSurface and AudioTrigger strategies (TEST-04c/d/e)', () => {
  it('delegates choice prompt, item frame, options, write surface, custom char counter and audio trigger to kit strategies', () => {
    const host = makeHost()
    const volume = makeVolume({
      question: {
        id: 'custom-q',
        BlockPrompt: ({ source, audioCue }) => (
          <div data-custom-prompt="">
            <span>{source}</span>
            {audioCue}
          </div>
        ),
        ItemFrame: ({ sourceLabel, number, cueChips, children }) => (
          <div data-custom-frame={sourceLabel}>
            <div data-frame-num="">{number}</div>
            <div data-frame-cues="">{cueChips}</div>
            {children}
          </div>
        ),
        ChoiceList: ({ groupProps, children }) => (
          <div data-custom-list="" {...groupProps}>
            {children}
          </div>
        ),
        ChoiceOption: ({ optionId, label, selected, onSelect }) => (
          <button type="button" data-custom-opt={optionId} aria-pressed={selected} onClick={onSelect}>
            {label}
          </button>
        ),
        VisualOptionGrid: ({ children }) => <div data-custom-visual-grid="">{children}</div>,
        VisualOptionCard: ({ optionId, badge, media, onSelect }) => (
          <button type="button" data-custom-visual-card={optionId} onClick={onSelect}>
            <span>{badge}</span>
            {media}
          </button>
        ),
      },
      writeSurface: {
        id: 'custom-write',
        countChars: (text) => text.replace(/\n/g, '').length,
        Container: ({ children }) => <div data-custom-write-box="">{children}</div>,
        Input: ({ value, onChange, ariaLabel }) => (
          <textarea data-custom-textarea="" aria-label={ariaLabel} value={value} onChange={(e) => onChange(e.target.value)} />
        ),
      },
      audioTrigger: {
        id: 'custom-audio',
        Render: ({ cue, onTrigger, ariaLabel }) => (
          <button type="button" data-custom-audio={cue.cueId} aria-label={ariaLabel} onClick={onTrigger}>
            {cue.label}
          </button>
        ),
      },
    })

    const { container } = render(<EbookChapterRenderer document={DOC} host={host} volume={volume} mode="crafted" />)

    expect(container.querySelector('[data-custom-prompt]')?.textContent).toContain('[1~2] 고르십시오.')
    expect(container.querySelector('[data-custom-frame="1"] [data-frame-num]')?.textContent).toContain('1')
    expect(container.querySelector('[data-custom-frame="53"] [data-frame-cues]')?.textContent).toContain('원인')
    expect(container.querySelector('[data-custom-list]')).not.toBeNull()
    expect(container.querySelector('[data-custom-write-box]')).not.toBeNull()
    expect(container.querySelector('[data-custom-textarea]')).not.toBeNull()
    expect(container.querySelector('[data-write-counter]')?.textContent).toContain('"count":4')

    fireEvent.click(container.querySelector('[data-custom-opt="o1"]')!)
    expect(host.onAnswerChange).toHaveBeenCalledWith(
      { blockId: 'c-1', itemId: 'c-i1', exerciseVersion: 1 },
      { kind: 'choice', optionIds: ['o1'] },
    )

    fireEvent.click(container.querySelector('[data-custom-audio="cue-a"]')!)
    expect(host.onPlayAudio).toHaveBeenCalledTimes(1)
  })
})
