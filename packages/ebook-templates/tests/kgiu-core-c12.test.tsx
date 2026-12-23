import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  fallbackReadingKit,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
  type EbookVolumeDefinition,
} from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'

afterEach(cleanup)

function makeHost(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-12', chapterId: 'ch-12', revisionId: 'rev-12' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, type = 'button', ariaLabel }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel }) => <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
      Textarea: ({ value, onChange, ariaLabel }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
    },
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
    translationLang: 'en',
    translations: {},
  }
}

const SPEAKING_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-grammar-in-use/beginner',
  pages: [
    {
      pageId: 'p1',
      pageOrder: 1,
      pageLabel: '50',
      pageKind: 'practice',
      blocks: [
        {
          blockId: 'sd-1',
          kind: 'speaking-drill',
          payload: {
            modelLines: [{ lineId: 'ml-1', speaker: '가', text: '어디에 가요?' }],
            cuePairs: [{ itemId: 'cp-1', chips: ['학교'], sampleAnswer: '학교에 가요.' }],
          },
        },
      ],
    },
  ],
}

describe('C12: optionalCapabilities.SpeakingDrill kit hook', () => {
  it('delegates speaking-drill to kit optionalCapabilities.SpeakingDrill in crafted mode and falls back to Core in reading mode', () => {
    const customVolume: EbookVolumeDefinition = {
      templateKey: 'korean-grammar-in-use/beginner',
      templateVersion: 1,
      kitVersion: 1,
      supportedSchemaVersions: [1],
      supportedBlockKinds: ['speaking-drill'],
      modes: ['crafted', 'reading'],
      kit: {
        ...fallbackReadingKit,
        optionalCapabilities: {
          SpeakingDrill: ({ block, mode }) => (
            <div data-custom-speaking-drill={block.blockId} data-custom-mode={mode}>
              custom-drill:{block.payload.modelLines[0]?.text}
            </div>
          ),
        },
      },
    }

    const crafted = render(
      <EbookChapterRenderer document={SPEAKING_DOC} host={makeHost()} volume={customVolume} mode="crafted" />,
    )
    const customNode = crafted.container.querySelector('[data-custom-speaking-drill="sd-1"]')
    expect(customNode).not.toBeNull()
    expect(customNode?.getAttribute('data-custom-mode')).toBe('crafted')
    expect(customNode?.textContent).toContain('어디에 가요?')

    cleanup()

    const reading = render(
      <EbookChapterRenderer document={SPEAKING_DOC} host={makeHost()} volume={customVolume} mode="reading" />,
    )
    expect(reading.container.querySelector('[data-custom-speaking-drill]')).toBeNull()
    expect(reading.container.querySelector('[data-speaking-variant]')).not.toBeNull()
    expect(reading.container.textContent).toContain('어디에 가요?')
  })

  it('uses Core SpeakingDrillView when a kit does not define SpeakingDrill', () => {
    const plainVolume: EbookVolumeDefinition = {
      templateKey: 'korean-grammar-in-use/beginner',
      templateVersion: 1,
      kitVersion: 1,
      supportedSchemaVersions: [1],
      supportedBlockKinds: ['speaking-drill'],
      modes: ['crafted', 'reading'],
      kit: fallbackReadingKit,
    }

    const { container } = render(
      <EbookChapterRenderer document={SPEAKING_DOC} host={makeHost()} volume={plainVolume} mode="crafted" />,
    )
    expect(container.querySelector('[data-speaking-variant="default"]')).not.toBeNull()
    expect(container.textContent).toContain('학교')
  })
})
