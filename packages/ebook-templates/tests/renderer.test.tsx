import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SAMPLE_CHAPTER_DOC } from '../fixtures/sample-chapter.ts'
import {
  EbookChapterRenderer,
  EbookFlagSvg,
  fallbackReadingKit,
  type EbookAnswerState,
  type EbookRuntimeHost,
  type EbookUiControls,
  type EbookVolumeDefinition,
} from '../src/core/renderer/index.ts'
import { CORE_BLOCK_KINDS, type EbookChapterDocument } from '../src/core/schema/index.ts'

afterEach(cleanup)

const testControls: EbookUiControls = {
  Button: ({ children, onClick, disabled, ariaDisabled, dataAction, ariaLabel, type = 'button' }) => (
    <button
      type={type}
      onClick={ariaDisabled ? undefined : onClick}
      disabled={disabled}
      aria-disabled={ariaDisabled || undefined}
      data-action={dataAction}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  ),
  Input: ({ value, onChange, placeholder, disabled, ariaLabel, invalid }) => (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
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
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key, values) => (values ? `${key}:${JSON.stringify(values)}` : key),
    controls: testControls,
    resolveMediaUrl: () => null,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(['v-hello']),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: true,
    translationLang: 'vi',
    translations: {
      'vocab:v-hello': 'Xin chào',
      'line:l-1': 'Bạn có khỏe không?',
    },
    ...overrides,
  }
}

describe('EbookChapterRenderer & Core Blocks (WBS-EBK-FND-03)', () => {
  it('falls back to Fallback Reading Kit when volume is null and renders fallbackText for missing custom chunk', () => {
    const host = makeHost()
    const { container } = render(<EbookChapterRenderer document={SAMPLE_CHAPTER_DOC} host={host} volume={null} mode="crafted" />)

    expect(container.querySelector('[data-ebook-mode="reading"]')).not.toBeNull()
    expect(screen.getByText('Greetings & Introductions')).toBeTruthy()
    expect(screen.getByText('Xin chào', { exact: false })).toBeTruthy()
    expect(screen.getByText('Bạn có khỏe không?')).toBeTruthy()
    expect(screen.getByText('Practice writing ㄱ (top-left to right, then down).')).toBeTruthy()
  })

  it('wires vocab save, audio playback, answer changes, check, and reset confirmation callbacks through EbookRuntimeHost', () => {
    const onOpenVocab = vi.fn()
    const onPlayAudio = vi.fn()
    const onAnswerChange = vi.fn()
    const onCheckBlock = vi.fn()
    const onRequestResetBlock = vi.fn()

    const answers: Record<string, EbookAnswerState> = {
      'b-fill-1:ex-fill-1': { value: { kind: 'text', value: '학생' }, exerciseVersion: 1, checked: true },
    }
    const host = makeHost({ answers, onOpenVocab, onPlayAudio, onAnswerChange, onCheckBlock, onRequestResetBlock })

    render(<EbookChapterRenderer document={SAMPLE_CHAPTER_DOC} host={host} />)

    fireEvent.click(screen.getByText('안녕하세요'))
    expect(onOpenVocab).toHaveBeenCalledWith(expect.objectContaining({ vocabId: 'v-hello', term: '안녕하세요', meaning: 'Xin chào' }))

    const input = screen.getByLabelText('Complete the greeting. #1')
    fireEvent.change(input, { target: { value: '대학생' } })
    expect(onAnswerChange).toHaveBeenCalledWith(
      { blockId: 'b-fill-1', itemId: 'ex-fill-1', exerciseVersion: 1 },
      { kind: 'text', value: '대학생' },
    )

    expect(screen.getByText('ebook.grade.correct')).toBeTruthy()

    const resetButtons = screen.getAllByText('ebook.exercise.reset')
    fireEvent.click(resetButtons[0]!)
    expect(onRequestResetBlock).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'ebook.exercise.resetConfirmAction' }))
    expect(onRequestResetBlock).toHaveBeenCalledWith({ blockId: 'b-fill-1', exerciseVersion: 1 })
  })

  it('shows unavailable_media state and avoids marking wrong when media is missing offline', () => {
    const answers: Record<string, EbookAnswerState> = {
      'b-fill-1:ex-fill-1': { value: { kind: 'text', value: 'wrong' }, exerciseVersion: 1, checked: true },
    }
    const host = makeHost({ answers })

    render(
      <EbookChapterRenderer
        document={SAMPLE_CHAPTER_DOC}
        host={host}
        availableMediaAssetIds={new Set<string>()}
      />,
    )

    expect(screen.getByText('ebook.grade.unavailable_media')).toBeTruthy()
    expect(screen.queryByText('ebook.grade.incorrect')).toBeNull()
  })

  it('contains zero Vietnamese diacritics anywhere in packages/ebook-templates/src (excluding language-purity.ts)', () => {
    const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
    const srcRoot = join(pkgRoot, 'src')
    const allowedExts = new Set(['.ts', '.tsx', '.css'])
    const vietnameseRe =
      /[ăâđêôơưĂÂĐÊÔƠƯáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i

    const walk = (dir: string, acc: string[] = []): string[] => {
      if (!existsSync(dir)) return acc
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full, acc)
        else if (allowedExts.has(extname(entry.name))) acc.push(full)
      }
      return acc
    }

    const violations: string[] = []
    for (const file of walk(srcRoot)) {
      const rel = relative(pkgRoot, file).split(sep).join('/')
      if (rel === 'src/core/schema/language-purity.ts') continue
      const content = readFileSync(file, 'utf8').normalize('NFC')
      const match = vietnameseRe.exec(content)
      if (match) {
        violations.push(`${rel}: matched "${match[0]}"`)
      }
    }
    expect(violations).toEqual([])
  })

  it('calls onAudioPending instead of onPlayAudio when track URL resolves to null, and renders cue label badge', () => {
    const onPlayAudio = vi.fn()
    const onAudioPending = vi.fn()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-audio',
          pageOrder: 1,
          pageLabel: '39',
          pageKind: 'listening-page',
          blocks: [
            {
              blockId: 'b-dial-pending',
              kind: 'dialogue',
              payload: {
                audioCue: { cueId: 'cue-t05', trackKey: 'cd1-track-05', label: 'CD1 TRACK 05' },
                speakers: [{ speakerId: 'spk-1', name: '민수' }],
                lines: [{ lineId: 'l-p1', speakerId: 'spk-1', text: '안녕하세요?' }],
              },
            },
          ],
        },
      ],
    }

    const pendingHost = makeHost({
      resolveAudioTrackUrl: () => null,
      onPlayAudio,
      onAudioPending,
    })

    const { rerender } = render(<EbookChapterRenderer document={doc} host={pendingHost} />)
    expect(screen.getByText('CD1 TRACK 05')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'CD1 TRACK 05 — ebook.audio.play' }))
    expect(onAudioPending).toHaveBeenCalledWith(expect.objectContaining({ cueId: 'cue-t05', trackKey: 'cd1-track-05' }))
    expect(onPlayAudio).not.toHaveBeenCalled()

    const readyHost = makeHost({
      resolveAudioTrackUrl: (key) => (key === 'cd1-track-05' ? 'https://cdn.example/t05.mp3' : null),
      onPlayAudio,
      onAudioPending,
    })
    rerender(<EbookChapterRenderer document={doc} host={readyHost} />)
    fireEvent.click(screen.getByRole('button', { name: 'CD1 TRACK 05 — ebook.audio.play' }))
    expect(onPlayAudio).toHaveBeenCalledWith(expect.objectContaining({ cueId: 'cue-t05' }))
  })

  it('renders EbookFlagSvg for all 16 Book 1 countries and fallback badge for unknown code', () => {
    const codes = ['kr', 'vn', 'my', 'jp', 'us', 'cn', 'th', 'au', 'mn', 'id', 'ph', 'in', 'gb', 'de', 'fr', 'ru']
    const { container } = render(
      <div>
        {codes.map((code) => (
          <EbookFlagSvg key={code} code={code} />
        ))}
        <EbookFlagSvg code="zz" />
      </div>,
    )
    for (const code of codes) {
      expect(container.querySelector(`svg[data-flag-code="${code}"]`)).not.toBeNull()
    }
    const fallback = container.querySelector('svg[data-flag-code="zz"]')
    expect(fallback).not.toBeNull()
    expect(fallback?.textContent).toContain('ZZ')
  })

  it('renders full Kit v1 blocks: flags/images on vocab/match/choice, multi-blank fill, exercise-table grading, speaking-drill sample toggle, artifact-card, illustration-gallery, notebook write, and chapterAccent', () => {
    const onAnswerChange = vi.fn()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      chapterAccent: 'secondary',
      pages: [
        {
          pageId: 'p-kit',
          pageOrder: 1,
          pageLabel: '45',
          pageKind: 'practice-page',
          blocks: [
            {
              blockId: 'b-note-tr',
              kind: 'page-note',
              payload: { tone: 'tip' },
            },
            {
              blockId: 'b-gram-tr',
              kind: 'grammar-box',
              payload: {
                title: '은/는',
                pattern: 'N + 은/는',
                examples: [{ lineId: 'l-g-1', text: '저는 학생입니다.' }],
              },
            },
            {
              blockId: 'b-vocab-media',
              kind: 'vocab-grid',
              payload: {
                entries: [
                  { vocabId: 'v-kr', term: '한국', flagCode: 'kr' },
                  { vocabId: 'v-stu', term: '학생', assetId: 'img-stu' },
                ],
              },
            },
            {
              blockId: 'b-match-media',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                leftItems: [
                  { itemId: 'm-1', label: '한국', flagCode: 'kr' },
                  { itemId: 'm-2', label: '베트남', flagCode: 'vn' },
                ],
                rightOptions: [
                  { optionId: 'mo-1', label: 'Korea', assetId: 'img-kr' },
                  { optionId: 'mo-2', label: 'Vietnam', assetId: 'img-vn' },
                ],
                pairs: [
                  { itemId: 'm-1', optionId: 'mo-1' },
                  { itemId: 'm-2', optionId: 'mo-2' },
                ],
              },
            },
            {
              blockId: 'b-choice-media',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'c-1',
                    options: [
                      { optionId: 'co-1', label: '일본', flagCode: 'jp' },
                      { optionId: 'co-2', label: '미국', flagCode: 'us' },
                    ],
                    correctOptionIds: ['co-1'],
                  },
                ],
              },
            },
            {
              blockId: 'b-fill-multi',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                audioCue: { cueId: 'cue-f1', trackKey: 'cd1-track-05', label: 'Track 05' },
                items: [
                  {
                    itemId: 'fm-1',
                    speaker: '가',
                    flagCode: 'vn',
                    segments: [
                      { kind: 'text', text: '저는 ' },
                      { kind: 'blank', blankId: 'fm-1-a', acceptedAnswers: ['베트남'] },
                      { kind: 'text', text: ' 사람' },
                      { kind: 'blank', blankId: 'fm-1-b', acceptedAnswers: ['입니다'] },
                      { kind: 'text', text: '.' },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'b-table-1',
              kind: 'exercise-table',
              exerciseVersion: 1,
              payload: {
                headers: ['이름', '나라'],
                rows: [
                  {
                    rowId: 'r-1',
                    cells: [
                      { kind: 'static', text: '민수' },
                      { kind: 'input', itemId: 't-cell-1', acceptedAnswers: ['한국'] },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'b-drill-1',
              kind: 'speaking-drill',
              payload: {
                variant: 'memo-card',
                modelLines: [{ lineId: 'dl-1', speaker: '가', text: '학생입니까?' }],
                cuePairs: [
                  {
                    itemId: 'dp-1',
                    chips: ['민지', '의사'],
                    struckChips: ['학생'],
                    flagCode: 'kr',
                    sampleAnswer: '민지 씨는 학생이 아닙니다. 의사입니다.',
                  },
                ],
              },
            },
            {
              blockId: 'b-art-1',
              kind: 'artifact-card',
              payload: {
                variant: 'id-card',
                title: '학생증',
                avatarAssetId: 'img-avatar',
                fields: [{ fieldId: 'f-name', label: '이름', value: '김민수' }],
              },
            },
            {
              blockId: 'b-gal-1',
              kind: 'illustration-gallery',
              payload: {
                columns: 2,
                items: [
                  { itemId: 'g-1', assetId: 'img-g1', alt: 'Bow greeting', caption: '인사 1' },
                  { itemId: 'g-2', assetId: 'img-g2', alt: 'Handshake', caption: '인사 2' },
                ],
              },
            },
            {
              blockId: 'b-write-nb',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [{ itemId: 'w-1' }],
              },
            },
            {
              blockId: 'b-ill-tr',
              kind: 'illustration',
              payload: { assetId: 'img-hero', alt: 'Fallback alt' },
            },
          ],
        },
      ],
    }

    const answers: Record<string, EbookAnswerState> = {
      'b-fill-multi:fm-1-a': { value: { kind: 'text', value: '베트남' }, exerciseVersion: 1, checked: true },
      'b-fill-multi:fm-1-b': { value: { kind: 'text', value: '입니다' }, exerciseVersion: 1, checked: true },
      'b-table-1:t-cell-1': { value: { kind: 'text', value: '한국' }, exerciseVersion: 1, checked: true },
    }

    const host = makeHost({
      answers,
      onAnswerChange,
      resolveMediaUrl: (id) => `https://media.example/${id}.png`,
      translations: {
        'block:b-note-tr': 'Useful Tip',
        'note:b-note-tr': 'Translated tip body only.',
        'explain:b-gram-tr': 'Topic particle explanation.',
        'prompt:b-fill-multi': 'Listen and fill in both blanks.',
        'itemPrompt:b-choice-media:c-1': 'Pick the matching country.',
        'prompt:b-table-1': 'Complete the table.',
        'caption:b-ill-tr': 'Localized caption',
        'alt:b-ill-tr': 'Localized alt text',
      },
    })

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={host}
        availableTrackKeys={new Set(['cd1-track-05'])}
        availableMediaAssetIds={new Set(['img-stu', 'img-kr', 'img-vn', 'img-avatar', 'img-g1', 'img-g2', 'img-hero'])}
      />,
    )

    expect(container.querySelector('[data-chapter-accent="secondary"]')).not.toBeNull()
    expect(screen.getByText('Translated tip body only.')).toBeTruthy()
    expect(screen.getByText('Topic particle explanation.')).toBeTruthy()
    expect(screen.getByText('Listen and fill in both blanks.')).toBeTruthy()
    expect(screen.getByText('Pick the matching country.')).toBeTruthy()
    expect(screen.getByText('Localized caption')).toBeTruthy()
    expect(screen.getByAltText('Localized alt text')).toBeTruthy()
    expect(container.querySelector('img[src="https://media.example/img-stu.png"]')).not.toBeNull()
    expect(container.querySelector('img[src="https://media.example/img-kr.png"]')).not.toBeNull()
    expect(container.querySelector('svg[data-flag-code="jp"]')).not.toBeNull()

    expect(screen.getByText('ebook.exercise.score:{"correct":2,"total":2}')).toBeTruthy()
    expect(screen.getByText('ebook.exercise.score:{"correct":1,"total":1}')).toBeTruthy()

    const struck = screen.getByText('학생', { selector: 'span.line-through' })
    expect(struck).toBeTruthy()
    expect(screen.getByText('ebook.example.defaultLabel')).toBeTruthy()
    expect(screen.queryByText('민지 씨는 학생이 아닙니다. 의사입니다.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'ebook.drill.showSample' }))
    expect(screen.getByText('민지 씨는 학생이 아닙니다. 의사입니다.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'ebook.drill.hideSample' }))
    expect(screen.queryByText('민지 씨는 학생이 아닙니다. 의사입니다.')).toBeNull()

    expect(container.querySelector('[data-artifact-variant="id-card"]')).not.toBeNull()
    expect(screen.getByText('김민수')).toBeTruthy()
    expect(screen.getByText('인사 1')).toBeTruthy()
    expect(screen.getByText('인사 2')).toBeTruthy()
    expect(container.querySelector('[data-write-surface="notebook"]')).not.toBeNull()
  })

  it('marks track-dependent exercises unavailable_media when availableTrackKeys excludes their trackKey, and renders reading-passage speaker avatar plus business-card and blog-post artifacts', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-extra',
          pageOrder: 1,
          pageLabel: '43',
          pageKind: 'reading-page',
          blocks: [
            {
              blockId: 'b-read-spk',
              kind: 'reading-passage',
              payload: {
                paragraphs: [
                  { lineId: 'rp-1', speaker: '민지', avatarAssetId: 'img-minji', text: '안녕하세요? 저는 민지입니다.' },
                ],
              },
            },
            {
              blockId: 'b-art-biz',
              kind: 'artifact-card',
              payload: {
                variant: 'business-card',
                title: '한국무역',
                fields: [{ fieldId: 'bf-1', label: '이름', value: '박준호' }],
              },
            },
            {
              blockId: 'b-art-blog',
              kind: 'artifact-card',
              payload: {
                variant: 'blog-post',
                title: '내 블로그',
                avatarAssetId: 'img-blog',
                lines: [{ lineId: 'bl-1', text: '오늘 친구를 만났습니다.' }],
              },
            },
            {
              blockId: 'b-fill-track',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                audioCue: { cueId: 'cue-missing', trackKey: 'cd1-track-99' },
                items: [{ itemId: 'ft-1', promptBefore: '이름:', acceptedAnswers: ['민지'] }],
              },
            },
          ],
        },
      ],
    }

    const answers: Record<string, EbookAnswerState> = {
      'b-fill-track:ft-1': { value: { kind: 'text', value: 'wrong' }, exerciseVersion: 1, checked: true },
    }

    const host = makeHost({
      answers,
      resolveMediaUrl: (id) => `https://media.example/${id}.png`,
    })

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={host}
        availableTrackKeys={new Set<string>()}
      />,
    )

    expect(screen.getByAltText('민지')).toBeTruthy()
    expect(container.querySelector('[data-artifact-variant="business-card"]')).not.toBeNull()
    expect(container.querySelector('[data-artifact-variant="blog-post"]')).not.toBeNull()
    expect(screen.getByText('박준호')).toBeTruthy()
    expect(screen.getByText('오늘 친구를 만났습니다.')).toBeTruthy()
    expect(screen.getByText('ebook.grade.unavailable_media')).toBeTruthy()
    expect(screen.queryByText('ebook.grade.incorrect')).toBeNull()
  })

  it('preserves neutral Tailwind fallback classes on id-card, memo-card, glossary-box, and notebook in crafted mode under non-Book-1 volumes', () => {
    const nonBook1Volume: EbookVolumeDefinition = {
      templateKey: 'korean-general/book-2',
      templateVersion: 1,
      kitVersion: 1,
      supportedSchemaVersions: [1],
      supportedBlockKinds: CORE_BLOCK_KINDS,
      modes: ['crafted', 'reading'],
      kit: fallbackReadingKit,
    }

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-2',
      pages: [
        {
          pageId: 'p-fallback-classes',
          pageOrder: 1,
          pageLabel: '12',
          pageKind: 'practice-page',
          blocks: [
            {
              blockId: 'b-id-crafted',
              kind: 'artifact-card',
              payload: {
                variant: 'id-card',
                title: '학생증',
                fields: [{ fieldId: 'f-1', label: '이름', value: '민수' }],
              },
            },
            {
              blockId: 'b-memo-crafted',
              kind: 'speaking-drill',
              payload: {
                variant: 'memo-card',
                modelLines: [{ lineId: 'ml-1', text: '안녕하세요?' }],
                cuePairs: [{ itemId: 'cp-1', chips: ['민수'] }],
              },
            },
            {
              blockId: 'b-gloss-crafted',
              kind: 'glossary-box',
              payload: {
                entries: [{ vocabId: 'gv-1', term: '학교' }],
              },
            },
            {
              blockId: 'b-nb-crafted',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [{ itemId: 'nw-1' }],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost()} volume={nonBook1Volume} mode="crafted" />,
    )

    const idHeader = container.querySelector('[data-artifact-variant="id-card"] header')
    expect(idHeader?.className).toContain('eb-artifact-banner')
    expect(idHeader?.className).not.toContain('bg-muted/50')

    const memoCard = container.querySelector('.eb-memo-card')
    expect(memoCard?.className).toContain('eb-memo-card')
    expect(memoCard?.className).not.toContain('bg-muted/20')

    const glossaryBox = container.querySelector('[data-vocab-kind="glossary-box"]')
    expect(glossaryBox?.className).toContain('eb-glossary-surface')
    expect(glossaryBox?.className).not.toContain('bg-muted/20')

    const notebook = container.querySelector('[data-write-surface="notebook"]')
    expect(notebook?.className).toContain('eb-notebook-surface')
    expect(notebook?.className).not.toContain('bg-muted/20')
  })

  it('does not display a 0/0 score or Check button for an all-draft exercise-table', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-draft-table',
          pageOrder: 1,
          pageLabel: '47',
          pageKind: 'writing-page',
          blocks: [
            {
              blockId: 'b-table-draft',
              kind: 'exercise-table',
              exerciseVersion: 1,
              payload: {
                headers: ['이름', '메모'],
                rows: [
                  {
                    rowId: 'dr-1',
                    cells: [
                      { kind: 'static', text: '나' },
                      { kind: 'input', itemId: 'dt-cell-1' },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const answers: Record<string, EbookAnswerState> = {
      'b-table-draft:dt-cell-1': { value: { kind: 'text', value: '학생입니다' }, exerciseVersion: 1, checked: true },
    }

    render(<EbookChapterRenderer document={doc} host={makeHost({ answers })} />)

    expect(screen.getByText('ebook.grade.draft')).toBeTruthy()
    expect(screen.queryByText(/ebook\.exercise\.score/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'ebook.exercise.check' })).toBeNull()
  })

  it('renders exercise-fill layout="dialogue" without per-line item numbers, keeps punctuation attached with BookBlankInput, and orders ItemNumber before speaker in sentences layout', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-fill-modes',
          pageOrder: 1,
          pageLabel: '41',
          pageKind: 'listening-page',
          blocks: [
            {
              blockId: 'b-fill-dlg',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                layout: 'dialogue',
                items: [
                  {
                    itemId: 'dlg-l1',
                    speaker: '민수',
                    segments: [
                      { kind: 'text', text: '안녕하세요? 어느 나라 ' },
                      { kind: 'blank', blankId: 'dlg-b1', acceptedAnswers: ['사람'] },
                      { kind: 'text', text: '? 반가워요.' },
                    ],
                  },
                  {
                    itemId: 'dlg-l2',
                    speaker: '지민',
                    promptBefore: '저는 ',
                    promptAfter: ', 반갑습니다.',
                    acceptedAnswers: ['한국 사람'],
                  },
                ],
              },
            },
            {
              blockId: 'b-fill-sent',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'sent-1',
                    speaker: '수빈',
                    promptBefore: '저는 ',
                    promptAfter: '.',
                    acceptedAnswers: ['학생'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} />)
    const dialogueBlock = container.querySelector('[data-block="b-fill-dlg"]')!
    expect(dialogueBlock.querySelector('[data-fill-layout="dialogue"]')).not.toBeNull()
    expect(dialogueBlock.textContent).not.toContain('(1)')
    expect(dialogueBlock.textContent).not.toContain('(2)')

    const blankInputs = dialogueBlock.querySelectorAll('input.eb-blank-input')
    expect(blankInputs).toHaveLength(2)
    expect(blankInputs[0]!.closest('span.whitespace-nowrap')?.textContent).toBe('?')
    expect(blankInputs[1]!.closest('span.whitespace-nowrap')?.textContent).toBe(',')
    expect(blankInputs[0]!.getAttribute('data-hit')).toBe('inline')
    expect(blankInputs[0]!.hasAttribute('data-ebook-blank')).toBe(true)

    const sentenceBlock = container.querySelector('[data-block="b-fill-sent"]')!
    const text = sentenceBlock.textContent ?? ''
    expect(text.indexOf('1')).toBeLessThan(text.indexOf('수빈:'))
  })

  it('renders ONE shared BookVisualLegend for exercise-match with images and compact selectable circled-letter buttons', () => {
    const onAnswerChange = vi.fn()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-match-vis',
          pageOrder: 1,
          pageLabel: '40',
          pageKind: 'listening-page',
          blocks: [
            {
              blockId: 'b-match-vis',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                leftItems: [
                  { itemId: 'mv-1', label: '박수빈' },
                  { itemId: 'mv-2', label: '김민수' },
                ],
                rightOptions: [
                  { optionId: 'mvo-a', label: 'ⓐ', assetId: 'img-a' },
                  { optionId: 'mvo-b', label: 'ⓑ', assetId: 'img-b' },
                  { optionId: 'mvo-c', label: 'ⓒ', assetId: 'img-c' },
                ],
                pairs: [
                  { itemId: 'mv-1', optionId: 'mvo-a' },
                  { itemId: 'mv-2', optionId: 'mvo-b' },
                ],
              },
            },
          ],
        },
      ],
    }

    const host = makeHost({
      onAnswerChange,
      resolveMediaUrl: (id) => `https://media.example/${id}.png`,
      answers: {
        'b-match-vis:mv-1': { value: { kind: 'match', optionId: 'mvo-a' }, exerciseVersion: 1 },
      },
    })

    const { container } = render(<EbookChapterRenderer document={doc} host={host} />)
    expect(container.querySelectorAll('[data-visual-legend]')).toHaveLength(1)
    expect(container.querySelectorAll('img[src="https://media.example/img-a.png"]')).toHaveLength(1)
    expect(container.querySelectorAll('img[src="https://media.example/img-b.png"]')).toHaveLength(1)
    expect(container.querySelectorAll('img[src="https://media.example/img-c.png"]')).toHaveLength(1)

    const optAButtons = screen.getAllByRole('button', { name: 'ⓐ' })
    expect(optAButtons).toHaveLength(2)
    expect(optAButtons[0]?.getAttribute('aria-pressed')).toBe('true')
    expect(optAButtons[1]?.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(screen.getAllByRole('button', { name: 'ⓑ' })[1]!)
    expect(onAnswerChange).toHaveBeenCalledWith(
      { blockId: 'b-match-vis', itemId: 'mv-2', exerciseVersion: 1 },
      { kind: 'match', optionId: 'mvo-b' },
    )
  })

  it('renders 2-col BookImageOptionCard grid for visual exercise-choice and compact aria-pressed O/X buttons for binary choice', () => {
    const onAnswerChange = vi.fn()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-choice-modes',
          pageOrder: 1,
          pageLabel: '39',
          pageKind: 'listening-page',
          blocks: [
            {
              blockId: 'b-choice-img',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'ci-1',
                    options: [
                      { optionId: 'cio-a', label: 'ⓐ', assetId: 'img-opt-a' },
                      { optionId: 'cio-b', label: 'ⓑ', assetId: 'img-opt-b' },
                    ],
                    correctOptionIds: ['cio-a'],
                  },
                ],
              },
            },
            {
              blockId: 'b-choice-ox',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'cox-1',
                    prompt: '민수 씨는 학생입니다.',
                    options: [
                      { optionId: 'cox-o', label: 'O' },
                      { optionId: 'cox-x', label: 'X' },
                    ],
                    correctOptionIds: ['cox-o'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const host = makeHost({
      onAnswerChange,
      resolveMediaUrl: (id) => `https://media.example/${id}.png`,
      answers: {
        'b-choice-ox:cox-1': { value: { kind: 'choice', optionIds: ['cox-o'] }, exerciseVersion: 1 },
      },
    })

    const { container } = render(<EbookChapterRenderer document={doc} host={host} />)
    const imgGrid = container.querySelector('[data-choice-layout="image-grid"]')
    expect(imgGrid?.className).toContain('grid-cols-2')
    expect(imgGrid?.querySelectorAll('button.eb-image-card')).toHaveLength(2)

    const oxRow = container.querySelector('[data-choice-layout="binary-compact"]')
    expect(oxRow).not.toBeNull()
    const oBtn = screen.getByRole('button', { name: 'O' })
    const xBtn = screen.getByRole('button', { name: 'X' })
    expect(oBtn.getAttribute('aria-pressed')).toBe('true')
    expect(oBtn.className).toContain('eb-choice-selected')
    expect(xBtn.getAttribute('aria-pressed')).toBe('false')
  })

  it('renders unified BookAudioCapsule for loading/playing/idle states and compact icon-only audio on vocab rows', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-audio-states',
          pageOrder: 1,
          pageLabel: '39',
          pageKind: 'listening-page',
          blocks: [
            {
              blockId: 'b-vocab-aud',
              kind: 'vocab-grid',
              payload: {
                entries: [
                  {
                    vocabId: 'v-aud-1',
                    term: '한국',
                    audioCue: { cueId: 'cue-v1', trackKey: 'cd1-v1', label: 'Track V1' },
                  },
                ],
              },
            },
            {
              blockId: 'b-dial-aud',
              kind: 'dialogue',
              payload: {
                audioCue: { cueId: 'cue-d1', trackKey: 'cd1-d1', label: 'CD1 TRACK 09' },
                speakers: [{ speakerId: 's1', name: '민수' }],
                lines: [{ lineId: 'l1', speakerId: 's1', text: '안녕하세요?' }],
              },
            },
          ],
        },
      ],
    }

    const { rerender, container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({ audioState: { activeCueId: 'cue-d1', status: 'loading' } })}
      />,
    )

    const capsuleLoading = screen.getByRole('button', { name: 'CD1 TRACK 09 — ebook.audio.loading' })
    expect(capsuleLoading.getAttribute('data-audio-status')).toBe('loading')
    expect(container.querySelector('.eb-audio-icon-btn')).not.toBeNull()

    rerender(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({ audioState: { activeCueId: 'cue-d1', status: 'playing' } })}
      />,
    )
    const capsulePlaying = screen.getByRole('button', { name: 'CD1 TRACK 09 — ebook.audio.playing' })
    expect(capsulePlaying.getAttribute('data-audio-status')).toBe('playing')
    expect(capsulePlaying.getAttribute('aria-pressed')).toBe('true')
  })

  it('renders BookRevealDisclosure with aria-expanded, structured sampleLines, and legacy sampleAnswer speaker split preserving slash inside names', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-drill-lines',
          pageOrder: 1,
          pageLabel: '38',
          pageKind: 'speaking-page',
          blocks: [
            {
              blockId: 'b-drill-multi',
              kind: 'speaking-drill',
              payload: {
                variant: 'memo-card',
                modelLines: [{ lineId: 'dm-1', speaker: '가', text: '어느 나라 사람이에요?' }],
                cuePairs: [
                  {
                    itemId: 'dc-structured',
                    chips: ['민수', '한국'],
                    sampleLines: [
                      { speaker: '가', text: '어느 나라 사람이에요?' },
                      { speaker: '나', text: '한국 사람이에요.' },
                    ],
                  },
                  {
                    itemId: 'dc-legacy',
                    chips: ['마이클/존', '미국'],
                    sampleAnswer: '가: 이름이 뭐예요? / 나: 저는 마이클/존이에요.',
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} />)
    const toggles = screen.getAllByRole('button', { name: 'ebook.drill.showSample' })
    expect(toggles).toHaveLength(2)
    expect(toggles[0]?.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(toggles[0]!)
    expect(toggles[0]?.getAttribute('aria-expanded')).toBe('true')
    const structuredPanel = container.querySelector('[data-drill-sample="dc-structured"]')!
    expect(structuredPanel.querySelectorAll('p')).toHaveLength(2)
    expect(structuredPanel.textContent).toContain('가:어느 나라 사람이에요?')
    expect(structuredPanel.textContent).toContain('나:한국 사람이에요.')

    fireEvent.click(toggles[1]!)
    const legacyPanel = container.querySelector('[data-drill-sample="dc-legacy"]')!
    expect(legacyPanel.querySelectorAll('p')).toHaveLength(2)
    expect(legacyPanel.textContent).toContain('저는 마이클/존이에요.')
  })

  it('disables Check and hides Reset when answeredCount is 0; uses inline 2-step reset with onResetBlockImmediate on objective blocks (cancels on Escape) and ConfirmDialog onRequestResetBlock on exercise-write', () => {
    const onResetBlockImmediate = vi.fn()
    const onRequestResetBlock = vi.fn()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-reset',
          pageOrder: 1,
          pageLabel: '44',
          pageKind: 'practice-page',
          blocks: [
            {
              blockId: 'b-obj-empty',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [{ itemId: 'e-1', promptBefore: '저는 ', acceptedAnswers: ['학생'] }],
              },
            },
            {
              blockId: 'b-obj-filled',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [{ itemId: 'f-1', promptBefore: '저는 ', acceptedAnswers: ['학생'] }],
              },
            },
            {
              blockId: 'b-write-filled',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                items: [{ itemId: 'w-1' }],
              },
            },
          ],
        },
      ],
    }

    const host = makeHost({
      onResetBlockImmediate,
      onRequestResetBlock,
      answers: {
        'b-obj-filled:f-1': { value: { kind: 'text', value: '학생' }, exerciseVersion: 1 },
        'b-write-filled:w-1': { value: { kind: 'text', value: '자기소개 초안' }, exerciseVersion: 1 },
      },
    })

    const { container } = render(<EbookChapterRenderer document={doc} host={host} />)

    const emptyBlock = container.querySelector('[data-block="b-obj-empty"]')!
    const emptyCheckBtn = emptyBlock.querySelector('button')!
    expect(emptyCheckBtn.getAttribute('aria-disabled')).toBe('true')
    expect(emptyBlock.textContent).not.toContain('ebook.exercise.reset')

    const filledBlock = container.querySelector('[data-block="b-obj-filled"]')!
    const filledResetBtn = Array.from(filledBlock.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'ebook.exercise.reset',
    )!
    fireEvent.click(filledResetBtn)
    expect(filledBlock.querySelector('[data-inline-reset-confirm]')).not.toBeNull()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(filledBlock.querySelector('[data-inline-reset-confirm]')).toBeNull()

    fireEvent.click(
      Array.from(filledBlock.querySelectorAll('button')).find((btn) => btn.textContent === 'ebook.exercise.reset')!,
    )
    fireEvent.click(screen.getByRole('button', { name: 'ebook.exercise.resetConfirmAction' }))
    expect(onResetBlockImmediate).toHaveBeenCalledWith({ blockId: 'b-obj-filled', exerciseVersion: 1 })
    expect(onRequestResetBlock).not.toHaveBeenCalled()

    const writeBlock = container.querySelector('[data-block="b-write-filled"]')!
    const writeResetBtn = Array.from(writeBlock.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'ebook.exercise.reset',
    )!
    fireEvent.click(writeResetBtn)
    expect(writeBlock.querySelector('[data-inline-reset-confirm]')).not.toBeNull()
    expect(onRequestResetBlock).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'ebook.exercise.resetConfirmAction' }))
    expect(onResetBlockImmediate).toHaveBeenCalledWith({ blockId: 'b-write-filled', exerciseVersion: 1 })
  })

  it('locks graded answers after Check, renders BookWriteArea surfaces, and underlines __text__ tokens', () => {
    const onAnswerChange = vi.fn()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-lock',
          pageOrder: 1,
          pageLabel: '48',
          pageKind: 'pronunciation-page',
          blocks: [
            {
              blockId: 'b-pron',
              kind: 'reading-passage',
              payload: {
                paragraphs: [{ lineId: 'p1', text: '(1) 한__국__ — 한__국어__' }],
              },
            },
            {
              blockId: 'b-choice-locked',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'q1',
                    prompt: 'Choose O or X',
                    options: [
                      { optionId: 'o', label: 'O' },
                      { optionId: 'x', label: 'X' },
                    ],
                    correctOptionIds: ['o'],
                  },
                ],
              },
            },
            {
              blockId: 'b-write-nb',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [{ itemId: 'w1', prompt: 'Intro' }],
              },
            },
          ],
        },
      ],
    }

    const craftedVolume: EbookVolumeDefinition = {
      templateKey: 'korean-general/book-1',
      templateVersion: 1,
      kitVersion: 1,
      supportedSchemaVersions: [1],
      supportedBlockKinds: CORE_BLOCK_KINDS,
      modes: ['crafted', 'reading'],
      kit: fallbackReadingKit,
    }
    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        volume={craftedVolume}
        mode="crafted"
        host={makeHost({
          onAnswerChange,
          answers: {
            'b-choice-locked:q1': {
              value: { kind: 'choice', optionIds: ['o'] },
              exerciseVersion: 1,
              checked: true,
              outdated: false,
            },
          },
        })}
      />,
    )

    const underlines = Array.from(container.querySelectorAll('u.eb-text-underline')).map((el) => el.textContent)
    expect(underlines).toEqual(['국', '국어'])

    const choiceBlock = container.querySelector('[data-block="b-choice-locked"]')!
    const xBtn = Array.from(choiceBlock.querySelectorAll('button')).find((b) => b.textContent === 'X')!
    expect(xBtn.disabled).toBe(true)
    fireEvent.click(xBtn)
    expect(onAnswerChange).not.toHaveBeenCalled()

    const checkBtn = Array.from(choiceBlock.querySelectorAll('button')).find(
      (b) => b.textContent === 'ebook.exercise.check',
    )!
    expect(checkBtn.getAttribute('aria-disabled')).toBe('true')

    const nbTextarea = container.querySelector('textarea[data-ebook-write="notebook"]')
    expect(nbTextarea).not.toBeNull()
  })

  it('renders numbered visual pins at (x%, y%) on labeled-diagram and strips coordinate debug strings from VocabChip subtext', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-diag',
          pageOrder: 1,
          pageLabel: '35',
          pageKind: 'vocab-page',
          blocks: [
            {
              blockId: 'b-diag-1',
              kind: 'labeled-diagram',
              payload: {
                assetId: 'img-map',
                alt: 'Classroom map',
                hotspots: [
                  { itemId: 'hs-1', label: '칠판', x: 25, y: 35, vocabId: 'v-board' },
                  { itemId: 'hs-2', label: '책상', x: 70, y: 60 },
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
        host={makeHost({ resolveMediaUrl: () => 'https://media.example/map.png' })}
      />,
    )

    const pin1 = container.querySelector('[data-diagram-pin="hs-1"]') as HTMLElement | null
    const pin2 = container.querySelector('[data-diagram-pin="hs-2"]') as HTMLElement | null
    expect(pin1).not.toBeNull()
    expect(pin2).not.toBeNull()
    expect(pin1?.style.left).toBe('25%')
    expect(pin1?.style.top).toBe('35%')
    expect(pin2?.style.left).toBe('70%')
    expect(pin2?.style.top).toBe('60%')
    expect(container.textContent).not.toContain('25%, 35%')
    expect(container.textContent).not.toContain('70%, 60%')
  })

  it('applies --eb-font-scale and data-font-scale on [data-ebook-root] when fontScale differs from 1', () => {
    const { container } = render(
      <EbookChapterRenderer document={SAMPLE_CHAPTER_DOC} host={makeHost()} fontScale={1.2} />,
    )
    const root = container.querySelector('[data-ebook-root]') as HTMLElement | null
    expect(root?.getAttribute('data-font-scale')).toBe('1.2')
    expect(root?.style.getPropertyValue('--eb-font-scale')).toBe('1.2')
  })
})
