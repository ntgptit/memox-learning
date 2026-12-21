import type { EbookChapterDocument } from '../src/core/schema/index.ts'

export const SAMPLE_CHAPTER_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'demo/sample-1',
  direction: 'ltr',
  pages: [
    {
      pageId: 'p-cover',
      pageOrder: 1,
      pageLabel: '',
      side: 'right',
      pageKind: 'chapter-opener',
      blocks: [
        {
          blockId: 'b-head-1',
          region: 'header',
          kind: 'section-heading',
          payload: {
            badge: 'Unit 1',
            title: 'Greetings & Introductions',
            subtitle: 'Self-authored fixture for @memox/ebook-templates',
            level: 1,
          },
        },
        {
          blockId: 'b-vocab-1',
          region: 'main',
          kind: 'vocab-grid',
          payload: {
            title: 'Core Words',
            columns: 2,
            entries: [
              {
                vocabId: 'v-hello',
                term: '안녕하세요',
                romanization: 'annyeonghaseyo',
                audioCue: { cueId: 'c-v-hello', assetId: 'asset-audio-vocab', startMs: 0, endMs: 1400 },
                srsEligible: true,
              },
              {
                vocabId: 'v-student',
                term: '학생',
                romanization: 'haksaeng',
                audioCue: { cueId: 'c-v-student', assetId: 'asset-audio-vocab', startMs: 1500, endMs: 2600 },
                srsEligible: true,
              },
            ],
          },
        },
        {
          blockId: 'b-diagram-1',
          region: 'main',
          kind: 'labeled-diagram',
          payload: {
            assetId: 'asset-img-classroom',
            alt: 'Classroom seating diagram',
            hotspots: [
              { itemId: 'hs-board', label: '칠판', x: 50, y: 15, vocabId: 'v-board' },
              { itemId: 'hs-desk', label: '책상', x: 35, y: 65 },
            ],
          },
        },
      ],
    },
    {
      pageId: 'p-practice',
      pageOrder: 2,
      pageLabel: '14쪽',
      side: 'left',
      pageKind: 'practice-sheet',
      blocks: [
        {
          blockId: 'b-dial-1',
          kind: 'dialogue',
          payload: {
            title: 'Short Dialogue',
            audioCue: { cueId: 'c-dial-full', assetId: 'asset-audio-dial', transcriptFallback: 'A: 안녕하세요? B: 네, 안녕하세요.' },
            speakers: [
              { speakerId: 'spk-a', name: 'Mina', avatarAssetId: 'asset-img-mina' },
              { speakerId: 'spk-b', name: 'Jun' },
            ],
            lines: [
              { lineId: 'l-1', speakerId: 'spk-a', text: '안녕하세요?', audioCue: { cueId: 'c-dial-1', assetId: 'asset-audio-dial', startMs: 0, endMs: 1200 } },
              { lineId: 'l-2', speakerId: 'spk-b', text: '네, 안녕하세요.', audioCue: { cueId: 'c-dial-2', assetId: 'asset-audio-dial', startMs: 1300, endMs: 2800 } },
            ],
          },
        },
        {
          blockId: 'b-fill-1',
          kind: 'exercise-fill',
          exerciseVersion: 1,
          payload: {
            prompt: 'Complete the greeting.',
            wordBank: ['학생', '선생님'],
            items: [
              {
                itemId: 'ex-fill-1',
                promptBefore: '저는 ',
                promptAfter: '이에요.',
                acceptedAnswers: ['학생', '대학생'],
                audioCue: { cueId: 'c-ex-1', assetId: 'asset-audio-ex1' },
              },
            ],
          },
        },
        {
          blockId: 'b-choice-1',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: 'Pick the correct polite ending.',
            items: [
              {
                itemId: 'ex-choice-1',
                prompt: 'Which matches 학생?',
                options: [
                  { optionId: 'opt-1', label: '이에요' },
                  { optionId: 'opt-2', label: '예요' },
                ],
                correctOptionIds: ['opt-1'],
              },
            ],
          },
        },
        {
          blockId: 'b-match-1',
          kind: 'exercise-match',
          exerciseVersion: 1,
          payload: {
            prompt: 'Match each greeting to its reply.',
            leftItems: [
              { itemId: 'ex-match-1', label: '안녕하세요?' },
              { itemId: 'ex-match-2', label: '감사합니다.' },
            ],
            rightOptions: [
              { optionId: 'mopt-1', label: '네, 안녕하세요.' },
              { optionId: 'mopt-2', label: '천만에요.' },
            ],
            pairs: [
              { itemId: 'ex-match-1', optionId: 'mopt-1' },
              { itemId: 'ex-match-2', optionId: 'mopt-2' },
            ],
          },
        },
        {
          blockId: 'b-order-1',
          kind: 'exercise-order',
          exerciseVersion: 1,
          payload: {
            prompt: 'Arrange the words.',
            items: [
              {
                itemId: 'ex-order-1',
                tokens: [
                  { optionId: 'tok-1', text: '저는' },
                  { optionId: 'tok-2', text: '학생' },
                  { optionId: 'tok-3', text: '이에요' },
                ],
                correctOrders: [['tok-1', 'tok-2', 'tok-3']],
              },
            ],
          },
        },
        {
          blockId: 'b-write-1',
          kind: 'exercise-write',
          exerciseVersion: 1,
          payload: {
            prompt: 'Introduce yourself in one sentence.',
            items: [{ itemId: 'ex-write-1', prompt: 'Write your introduction:', minChars: 5 }],
          },
        },
        {
          blockId: 'b-custom-1',
          kind: 'custom',
          payload: {
            customTypeId: 'demo/sample-1:stroke-guide',
            payloadVersion: 1,
            fallbackText: 'Practice writing ㄱ (top-left to right, then down).',
            data: { glyph: 'ㄱ', strokes: 1 },
          },
        },
      ],
    },
  ],
}
