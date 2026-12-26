import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import {
  SEJONG_1_PROBE_DOCUMENT,
  SEJONG_1_PROBE_TRANSLATIONS_VI,
  SEJONG_1_REVIEW_PROBE_DOCUMENT,
  SEJONG_PROBE_SECRET_KO,
  SEJONG_PROBE_SECRET_VI,
} from '../fixtures/sejong-1-probe.ts'
import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookAnswerState,
  type EbookAudioPlaybackState,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import { gradeExerciseBlock, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

const LISTEN_PAGE = SEJONG_1_PROBE_DOCUMENT.pages.find((p) => p.pageId === 'sjp-07')!
const LISTEN_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'sejong/1',
  pages: [LISTEN_PAGE],
}

const CHECKABLE_IDS = ['lm1', 'lm2', 'lf1', 'lf2', 'lc1'] as const

function answerFor(id: (typeof CHECKABLE_IDS)[number], opts?: { outdated?: boolean; version?: number }): EbookAnswerState {
  const value =
    id === 'lm1' || id === 'lm2'
      ? ({ kind: 'match', optionId: id === 'lm1' ? 'rm1' : 'rm2' } as const)
      : id === 'lc1'
        ? ({ kind: 'choice', optionIds: ['near'] } as const)
        : ({ kind: 'text', value: id === 'lf1' ? '달역' : '별다리' } as const)
  return {
    value,
    exerciseVersion: opts?.version ?? 1,
    checked: true,
    outdated: opts?.outdated,
  }
}

function makeHost(
  answers: Record<string, EbookAnswerState>,
  audioStatus: EbookAudioPlaybackState['status'],
): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'sejong-1', chapterId: 'anti-spoiler', revisionId: 'rev-1' },
    sourceLang: 'ko',
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled }) => (
        <button type="button" onClick={onClick} disabled={disabled}>
          {children}
        </button>
      ),
      Input: ({ value, onChange }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: () => null,
    resolveAudioTrackUrl: () => 'https://example.test/probe-track-01.mp3',
    answers,
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: audioStatus === 'idle' ? null : 'sjp-cue-01', status: audioStatus },
    showTranslation: true,
    translationLang: 'vi',
    translations: SEJONG_1_PROBE_TRANSLATIONS_VI,
  }
}

describe('Sejong fail-closed anti-spoiler matrix (C5)', () => {
  it('holds the listening transcript across all 1,224 mode x volume x audio x guide x answer-state combinations', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    expect(volume).not.toBeNull()

    const answerScenarios: Array<{ label: string; answers: Record<string, EbookAnswerState>; allValid: boolean }> = []
    for (let mask = 0; mask < 32; mask += 1) {
      const answers: Record<string, EbookAnswerState> = {}
      CHECKABLE_IDS.forEach((id, bit) => {
        if ((mask & (1 << bit)) !== 0) {
          answers[`sjp-listen:${id}`] = answerFor(id)
        }
      })
      answerScenarios.push({ label: `mask-${String(mask)}`, answers, allValid: mask === 31 })
    }

    const withOutdated: Record<string, EbookAnswerState> = {}
    for (const id of CHECKABLE_IDS) {
      withOutdated[`sjp-listen:${id}`] = answerFor(id, { outdated: id === 'lc1' })
    }
    answerScenarios.push({ label: 'one-outdated', answers: withOutdated, allValid: false })

    const withWrongVersion: Record<string, EbookAnswerState> = {}
    for (const id of CHECKABLE_IDS) {
      withWrongVersion[`sjp-listen:${id}`] = answerFor(id, { version: id === 'lf2' ? 2 : 1 })
    }
    answerScenarios.push({ label: 'one-wrong-version', answers: withWrongVersion, allValid: false })

    expect(answerScenarios).toHaveLength(34)

    const modes = ['crafted', 'reading'] as const
    const volumes = [volume, null] as const
    const audioStatuses = ['idle', 'offline', 'error'] as const
    const guideSettings = [undefined, true, false] as const

    let renderCount = 0
    for (const mode of modes) {
      for (const vol of volumes) {
        for (const audioStatus of audioStatuses) {
          for (const showStudyGuide of guideSettings) {
            for (const scenario of answerScenarios) {
              const html = renderToStaticMarkup(
                <EbookChapterRenderer
                  document={LISTEN_DOC}
                  host={makeHost(scenario.answers, audioStatus)}
                  volume={vol}
                  mode={mode}
                  showStudyGuide={showStudyGuide}
                />,
              )
              renderCount += 1
              const shouldUnlock = scenario.allValid && showStudyGuide !== false
              const ctx = `${mode}/${vol ? 'sejong1' : 'null'}/${audioStatus}/guide=${String(showStudyGuide)}/${scenario.label}`
              if (shouldUnlock) {
                expect(html, ctx).toContain('달마을 역은 어디입니까?')
                expect(html, ctx).toContain('Ga Làng Trăng ở đâu?')
                expect(html, ctx).not.toContain('data-study-guide-masked="true"')
              } else {
                expect(html, ctx).not.toContain('달마을 역은 어디입니까?')
                expect(html, ctx).not.toContain('Ga Làng Trăng ở đâu?')
                expect(html, ctx).not.toContain(SEJONG_PROBE_SECRET_KO)
                expect(html, ctx).not.toContain(SEJONG_PROBE_SECRET_VI)
                expect(html, ctx).toContain('data-study-guide-masked="true"')
              }
            }
          }
        }
      }
    }

    expect(renderCount).toBe(1224)
  }, 30_000)

  it('grades unavailable listening audio track as unavailable_media across all five set answers without unlocking', () => {
    const listenBlock = LISTEN_PAGE.blocks.find((b) => b.blockId === 'sjp-listen')!
    expect(listenBlock.kind).toBe('exercise-set')
    if (listenBlock.kind !== 'exercise-set') return

    const grade = gradeExerciseBlock(
      listenBlock,
      {
        lm1: { kind: 'match', optionId: 'rm1' },
        lm2: { kind: 'match', optionId: 'rm2' },
        lf1: { kind: 'text', value: '달역' },
        lf2: { kind: 'text', value: '별다리' },
        lc1: { kind: 'choice', optionIds: ['near'] },
      },
      { availableTrackKeys: new Set() },
    )
    expect(grade.unavailableMediaCount).toBe(5)
    expect(grade.items.every((item) => item.status === 'unavailable_media')).toBe(true)
  })

  it('premarks only given review samples, excludes them from grading, and never exposes real answers before check', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const html = renderToStaticMarkup(
      <EbookChapterRenderer
        document={SEJONG_1_REVIEW_PROBE_DOCUMENT}
        host={makeHost({}, 'idle')}
        volume={volume}
        mode="crafted"
      />,
    )

    expect(html).toContain('data-given="true"')
    expect(html).toContain('data-given-option="so1" data-given-selected="true"')
    expect(html).not.toContain('data-choice-correct-revealed')

    const c1 = SEJONG_1_REVIEW_PROBE_DOCUMENT.pages[0]!.blocks.find((b) => b.blockId === 'sjr-c1')!
    if (c1.kind === 'exercise-choice') {
      const graded = gradeExerciseBlock(c1, { 'sjr-q1': { kind: 'choice', optionIds: ['q1o1'] } })
      expect(graded.gradableCount).toBe(1)
      expect(graded.correctCount).toBe(1)
      expect(graded.items.map((i) => i.itemId)).toEqual(['sjr-q1'])
    }
  })

  it('keeps the listening transcript locked when the audio player lives on the preceding page like the real chapter', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    expect(volume).not.toBeNull()
    const listenSet = LISTEN_PAGE.blocks.find((b) => b.blockId === 'sjp-listen')!
    const transcriptNote = LISTEN_PAGE.blocks.find((b) => b.appearance === 'sj-transcript')!
    if (listenSet.kind !== 'exercise-set') throw new Error('expected exercise-set')
    const setWithoutAudio = {
      ...listenSet,
      payload: { ...listenSet.payload, audioCue: undefined },
    }
    const splitDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [
        {
          pageId: 'sjp-split-left',
          pageOrder: 1,
          pageLabel: '28',
          side: 'left',
          pageKind: 'listening',
          blocks: [
            {
              blockId: 'sjp-split-audio',
              kind: 'example-box',
              appearance: 'sj-audio',
              payload: {
                lines: [
                  {
                    lineId: 'sjp-split-audio-line',
                    text: '듣기 음원',
                    audioCue: {
                      ...listenSet.payload.audioCue!,
                      transcriptFallback: '듣기 대본은 다음 쪽 문제의 정답을 확인한 후에 볼 수 있습니다.',
                    },
                  },
                ],
              },
            },
          ],
        },
        {
          pageId: 'sjp-split-right',
          pageOrder: 2,
          pageLabel: '29',
          side: 'right',
          pageKind: 'listening',
          studyGuideMode: 'after-check',
          blocks: [setWithoutAudio, transcriptNote],
        },
      ],
    }

    const partialAnswers: Record<string, EbookAnswerState> = {
      'sjp-listen:lm1': answerFor('lm1'),
      'sjp-listen:lf1': answerFor('lf1'),
    }
    const allCheckedAnswers: Record<string, EbookAnswerState> = {}
    for (const id of CHECKABLE_IDS) allCheckedAnswers[`sjp-listen:${id}`] = answerFor(id)

    for (const audioStatus of ['idle', 'offline', 'error'] as const) {
      const lockedHtml = renderToStaticMarkup(
        <EbookChapterRenderer document={splitDoc} host={makeHost(partialAnswers, audioStatus)} volume={volume} mode="crafted" />,
      )
      expect(lockedHtml, `locked/${audioStatus}`).not.toContain('달마을 역은 어디입니까?')
      expect(lockedHtml, `locked/${audioStatus}`).not.toContain(SEJONG_PROBE_SECRET_KO)
      expect(lockedHtml, `locked/${audioStatus}`).not.toContain(SEJONG_PROBE_SECRET_VI)
      expect(lockedHtml, `locked/${audioStatus}`).toContain('data-study-guide-masked="true"')

      const unlockedHtml = renderToStaticMarkup(
        <EbookChapterRenderer document={splitDoc} host={makeHost(allCheckedAnswers, audioStatus)} volume={volume} mode="crafted" />,
      )
      expect(unlockedHtml, `unlocked/${audioStatus}`).toContain('달마을 역은 어디입니까?')
      expect(unlockedHtml, `unlocked/${audioStatus}`).toContain('Ga Làng Trăng ở đâu?')
      expect(unlockedHtml, `unlocked/${audioStatus}`).not.toContain('data-study-guide-masked="true"')
    }
  })
})
