import type { EbookChapterDocument } from '../../src/core/schema/index.ts'

export const SEJONG_LAYOUT_WAVE2_PAGES: EbookChapterDocument['pages'] = [
  {
    pageId: 'sj-lay-15',
    pageOrder: 15,
    pageLabel: '115',
    side: 'right',
    pageKind: 'reading',
    blocks: [
      { blockId: 'w2-nt', kind: 'vocab-grid', appearance: 'sj-number-tiles', payload: { columns: 2, entries: [{ vocabId: 'w2-nt1', term: '첫째', assetId: 'wide' }, { vocabId: 'w2-nt2', term: '둘째', assetId: 'wide' }] } },
      { blockId: 'w2-vw', kind: 'vocab-grid', appearance: 'sj-vocab-words', payload: { columns: 2, entries: [{ vocabId: 'w2-vw1', term: '영(0)', assetId: 'wide' }, { vocabId: 'w2-vw2', term: '백(100)', assetId: 'wide' }] } },
      { blockId: 'w2-ea-g', kind: 'vocab-grid', appearance: 'sj-expression-above', payload: { columns: 1, entries: [{ vocabId: 'w2-eav1', term: '(산책)을 하다 = (산책)하다', assetId: 'wide' }] } },
      { blockId: 'w2-ea-ex', kind: 'example-box', appearance: 'sj-expression-above', payload: { lines: [{ lineId: 'w2-eal1', text: '아침에 산책**을 해요**. = 아침에 산책**해요**.' }] } },
      { blockId: 'w2-ga', kind: 'page-note', appearance: 'sj-attention-chips', payload: { tone: 'info', title: '주의하세요', body: '크다 + **겠** = 크겠어요.\n작다 + **겠** = 작겠어요.' } },
      {
        blockId: 'w2-nb', kind: 'exercise-fill', appearance: 'sj-number-boxes', exerciseVersion: 1,
        payload: {
          prompt: '1. 숫자를 한글로 쓰세요.', surface: 'sj-char-grid', columns: 2, wordBank: ['영', '백'],
          items: [
            { itemId: 'w2-nb1', sourceLabel: '1)', prompt: '0', assetId: 'thumb', segments: [{ kind: 'blank', blankId: 'w2-nb1-b', acceptedAnswers: ['영'], size: 'xs' }] },
            { itemId: 'w2-nb2', sourceLabel: '2)', prompt: '20', assetId: 'thumb', segments: [{ kind: 'blank', blankId: 'w2-nb2-b', acceptedAnswers: ['이십'], size: 's' }] },
          ],
        },
      },
      {
        blockId: 'w2-clk', kind: 'exercise-fill', appearance: 'sj-clock-table', exerciseVersion: 1,
        payload: {
          prompt: '2. 시간을 쓰세요.', columns: 3, wordBank: ['한', '두', '세', '오', '십'],
          items: [
            { itemId: 'w2-ck1', prompt: '1:05', segments: [{ kind: 'blank', blankId: 'w2-ck1-h', acceptedAnswers: ['한'], size: 'm' }, { kind: 'text', text: '시 ' }, { kind: 'blank', blankId: 'w2-ck1-m', acceptedAnswers: ['오'], size: 'm' }, { kind: 'text', text: '분' }] },
            { itemId: 'w2-ck2', prompt: '2:10', segments: [{ kind: 'blank', blankId: 'w2-ck2-h', acceptedAnswers: ['두'], size: 'm' }, { kind: 'text', text: '시 ' }, { kind: 'blank', blankId: 'w2-ck2-m', acceptedAnswers: ['십'], size: 'm' }, { kind: 'text', text: '분' }] },
            { itemId: 'w2-ck3', prompt: '3:05', segments: [{ kind: 'blank', blankId: 'w2-ck3-h', acceptedAnswers: ['세'], size: 'm' }, { kind: 'text', text: '시 ' }, { kind: 'blank', blankId: 'w2-ck3-m', acceptedAnswers: ['오'], size: 'm' }, { kind: 'text', text: '분' }] },
          ],
        },
      },
      {
        blockId: 'w2-twoc', kind: 'exercise-fill', appearance: 'sj-bank-two-color', exerciseVersion: 1,
        payload: {
          prompt: '3. 대화를 완성하세요.', layout: 'dialogue', wordBank: ['공원', '서점', '바다', '산', '에서', '에'],
          items: [{ itemId: 'w2-tc1', sourceLabel: '1)', lines: [{ lineId: 'w2-tc1a', speaker: '가', segments: [{ kind: 'text', text: '주말에 ' }, { kind: 'blank', blankId: 'w2-tc1-a', acceptedAnswers: ['공원'], size: 'm' }, { kind: 'blank', blankId: 'w2-tc1-b', acceptedAnswers: ['에서'], size: 's' }, { kind: 'text', text: ' 쉬어요.' }] }] }],
        },
      },
      {
        blockId: 'w2-chat', kind: 'dialogue', appearance: 'sj-chat',
        payload: {
          speakers: [{ speakerId: 'a', name: '하늘' }, { speakerId: 'b', name: '바다' }],
          lines: [
            { lineId: 'w2-ch1', speakerId: 'a', text: '안녕하세요?\n주말에 시간 있어요?' },
            { lineId: 'w2-ch2', speakerId: 'b', text: '네, 공원에서\n같이 산책해요.' },
          ],
        },
      },
      {
        blockId: 'w2-gchat', kind: 'exercise-fill', appearance: 'sj-grid-chat', exerciseVersion: 1,
        payload: {
          prompt: '4. 알맞은 말을 쓰세요.', surface: 'sj-char-grid',
          items: [
            { itemId: 'w2-gc1', assetId: 'thumb', segments: [{ kind: 'text', text: '우리 ' }, { kind: 'blank', blankId: 'w2-gc1-b', acceptedAnswers: ['산책해요'], size: 'm' }, { kind: 'text', text: '.' }] },
            { itemId: 'w2-gc2', assetId: 'thumb', lines: [{ lineId: 'w2-gc2a', segments: [{ kind: 'text', text: '좋아요.' }] }, { lineId: 'w2-gc2b', segments: [{ kind: 'text', text: '주말에 ' }, { kind: 'blank', blankId: 'w2-gc2-b1', acceptedAnswers: ['공원'], size: 's' }, { kind: 'text', text: '에서 ' }, { kind: 'blank', blankId: 'w2-gc2-b2', acceptedAnswers: ['만나요'], size: 'm' }, { kind: 'text', text: '.' }] }] },
          ],
        },
      },
      {
        blockId: 'w2-ord', kind: 'exercise-order', appearance: 'sj-order-pictures', exerciseVersion: 1,
        payload: {
          prompt: '5. 순서대로 고르세요.',
          items: [{ itemId: 'w2-o1', tokens: [{ optionId: 'w2-o1-1', text: '①', assetId: 'wide' }, { optionId: 'w2-o1-2', text: '②', assetId: 'wide' }, { optionId: 'w2-o1-3', text: '③', assetId: 'wide' }], correctOrders: [['w2-o1-1', 'w2-o1-2', 'w2-o1-3']] }],
        },
      },
      {
        blockId: 'w2-mm', kind: 'exercise-choice', appearance: 'sj-match-many', exerciseVersion: 1,
        payload: {
          prompt: '6. 알맞은 것을 모두 고르세요.',
          items: [{
            itemId: 'w2-mm1', prompt: '무엇을 했습니까?', assetId: 'thumb', multiple: true,
            options: [
              { optionId: 'w2-mm1-1', label: '① 산책', assetId: 'wide' },
              { optionId: 'w2-mm1-2', label: '② 독서', assetId: 'wide' },
              { optionId: 'w2-mm1-3', label: '③ 요리', assetId: 'wide' },
              { optionId: 'w2-mm1-4', label: '④ 운동', assetId: 'wide' },
            ],
            correctOptionIds: ['w2-mm1-1', 'w2-mm1-2'],
          }],
        },
      },
    ],
  },
]
