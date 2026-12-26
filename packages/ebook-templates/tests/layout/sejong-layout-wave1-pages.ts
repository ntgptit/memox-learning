import type { EbookPageModel } from '../../src/core/schema/index.ts'

export const SEJONG_LAYOUT_WAVE1_PAGES: readonly EbookPageModel[] = [
  {
    pageId: 'sj-lay-08',
    pageOrder: 8,
    pageLabel: '108',
    side: 'left',
    pageKind: 'grammar',
    blocks: [
      { blockId: 'sjl-w8-mascot', kind: 'illustration', appearance: 'sj-mascot', frame: { frameId: 'sjl-w8b', kind: 'sj-band' }, payload: { assetId: 'thumb', alt: '마스코트' } },
      { blockId: 'sjl-w8-head', kind: 'section-heading', appearance: 'sj-part-band', frame: { frameId: 'sjl-w8b', kind: 'sj-band' }, payload: { title: '문법' } },
      { blockId: 'sjl-w8-tab', kind: 'section-heading', appearance: 'sj-grammar-tab', frame: { frameId: 'sjl-w8c', kind: 'sj-grammar-card' }, payload: { title: '-습니다, -습니까' } },
      { blockId: 'sjl-w8-meaning', kind: 'page-note', appearance: 'sj-meaning', frame: { frameId: 'sjl-w8c', kind: 'sj-grammar-card' }, payload: { tone: 'info', title: '의미', body: '문장을 격식 있게 말할 때 씁니다.' } },
      { blockId: 'sjl-w8-form', kind: 'page-note', appearance: 'sj-form', frame: { frameId: 'sjl-w8c', kind: 'sj-grammar-card' }, payload: { tone: 'info', title: '형태', body: '동사 + **-습니다/-습니까**' } },
      {
        blockId: 'sjl-w8-tbl4', kind: 'cue-table', appearance: 'sj-form-table', frame: { frameId: 'sjl-w8c', kind: 'sj-grammar-card' },
        payload: { headers: ['받침', '명사', '와/과', '하고'], headerHidden: true, rowHeader: true, rows: [{ lineId: 'sjl-w8-r1', cells: ['받침 ○', '구름, 숲', '구름**과**, 숲**과**', '구름**하고**, 숲**하고**'] }, { lineId: 'sjl-w8-r2', cells: ['받침 ×', '바다, 나무', '바다**와**, 나무**와**', '바다**하고**, 나무**하고**'] }] },
      },
      { blockId: 'sjl-w8-form2', kind: 'page-note', appearance: 'sj-form-more', frame: { frameId: 'sjl-w8c', kind: 'sj-grammar-card' }, payload: { tone: 'info', body: '**안** + 동사' } },
      {
        blockId: 'sjl-w8-attn', kind: 'page-note', appearance: 'sj-attention', frame: { frameId: 'sjl-w8c', kind: 'sj-grammar-card' },
        payload: { tone: 'info', body: '• 첫째 규칙 예시입니다.\n예시 1\n• 둘째 규칙 예시입니다.\n예시 2\n• 셋째 규칙 예시입니다.\n예시 3\n• 넷째 규칙 예시입니다.\n예시 4\n• 다섯째 규칙 예시입니다.\n예시 5' },
      },
      { blockId: 'sjl-w8-ptab', kind: 'section-heading', appearance: 'sj-practice-tab', payload: { title: '연습 Ⅰ' } },
      {
        blockId: 'sjl-w8-drill', kind: 'exercise-table', appearance: 'sj-drill-table', exerciseVersion: 1,
        payload: {
          prompt: '〈보기〉와 같이 쓰세요.',
          headers: ['기본형', '-습니까?', '-습니다'],
          rows: [
            { rowId: 'sjl-w8-d0', cells: [{ kind: 'static', text: '보기 걷다' }, { kind: 'static', text: '걷습니까?' }, { kind: 'static', text: '걷습니다' }] },
            { rowId: 'sjl-w8-d1', cells: [{ kind: 'static', text: '1) 보다' }, { kind: 'input', itemId: 'sjl-w8-d1q', acceptedAnswers: ['봅니까?'] }, { kind: 'input', itemId: 'sjl-w8-d1s', acceptedAnswers: ['봅니다'] }] },
          ],
        },
      },
    ],
  },
  {
    pageId: 'sj-lay-09',
    pageOrder: 9,
    pageLabel: '109',
    side: 'right',
    pageKind: 'practice',
    blocks: [
      { blockId: 'sjl-w9-band', kind: 'section-heading', appearance: 'sj-part-band', frame: { frameId: 'sjl-w9-h', kind: 'sj-band' }, payload: { title: '어휘 및 문법 연습', level: 2 } },
      {
        blockId: 'sjl-w9-ft', kind: 'exercise-fill', appearance: 'sj-family-tree', exerciseVersion: 1,
        payload: {
          prompt: '1. 빈칸에 알맞은 말을 고르세요.',
          wordBank: ['별', '달', '해', '구름', '바람', '비'],
          items: [
            { itemId: 'sjl-w9-f1', assetId: 'thumb', segments: [{ kind: 'blank', blankId: 'sjl-w9-f1b', acceptedAnswers: ['해'], given: true }] },
            { itemId: 'sjl-w9-f2', sourceLabel: '1)', assetId: 'thumb', acceptedAnswers: ['달'] },
            { itemId: 'sjl-w9-f3', sourceLabel: '2)', assetId: 'thumb', acceptedAnswers: ['별'] },
            { itemId: 'sjl-w9-f4', assetId: 'thumb', segments: [{ kind: 'blank', blankId: 'sjl-w9-f4b', acceptedAnswers: ['구름'], given: true }] },
            { itemId: 'sjl-w9-f5', sourceLabel: '3)', assetId: 'thumb', acceptedAnswers: ['바람'] },
          ],
        },
      },
      {
        blockId: 'sjl-w9-dial', kind: 'exercise-fill', exerciseVersion: 1,
        payload: {
          prompt: '2. 대화를 완성하세요.', layout: 'dialogue',
          items: [{
            itemId: 'sjl-w9-dl1', sourceLabel: '1)',
            lines: [
              { lineId: 'sjl-w9-dl1a', speaker: '가', segments: [{ kind: 'text', text: '오늘 맑아요?' }] },
              { lineId: 'sjl-w9-dl1b', speaker: '나', segments: [{ kind: 'text', text: '아니요. ' }, { kind: 'blank', blankId: 'sjl-w9-dl1b-b', acceptedAnswers: ['흐려요'], size: 'm' }, { kind: 'text', text: '.' }] },
              { lineId: 'sjl-w9-dl1c', segments: [{ kind: 'text', text: '= 맑지 않아요.' }] },
            ],
          }],
        },
      },
    ],
  },
  {
    pageId: 'sj-lay-10',
    pageOrder: 10,
    pageLabel: '110',
    side: 'left',
    pageKind: 'listening',
    blocks: [
      { blockId: 'sjl-w10-mascot', kind: 'illustration', appearance: 'sj-mascot', frame: { frameId: 'sjl-w10b', kind: 'sj-band' }, payload: { assetId: 'thumb', alt: '마스코트' } },
      { blockId: 'sjl-w10-head', kind: 'section-heading', appearance: 'sj-part-band', frame: { frameId: 'sjl-w10b', kind: 'sj-band' }, payload: { title: '듣고 말하기' } },
      { blockId: 'sjl-w10-scene', kind: 'illustration', appearance: 'sj-listening-scene', frame: { frameId: 'sjl-w10-sr', kind: 'sj-plain' }, payload: { assetId: 'wide', alt: '대화 장면' } },
      { blockId: 'sjl-w10-photo', kind: 'illustration', appearance: 'sj-photo-below', frame: { frameId: 'sjl-w10-sr', kind: 'sj-plain', column: 2 }, payload: { assetId: 'wide', alt: '참고 사진' } },
    ],
  },
  {
    pageId: 'sj-lay-11',
    pageOrder: 11,
    pageLabel: '111',
    side: 'right',
    pageKind: 'listening',
    blocks: [
      {
        blockId: 'sjl-w11-set', kind: 'exercise-set', appearance: 'sj-boxed-item', exerciseVersion: 1,
        payload: {
          parts: [
            {
              partId: 'box', kind: 'exercise-fill', prompt: '알맞은 것을 고르세요.',
              payload: {
                wordBank: ['책', '연필', '지우개'],
                items: [{ itemId: 'sjl-w11-b1', assetId: 'wide', lines: [{ lineId: 'sjl-w11-b1a', segments: [{ kind: 'text', text: '책상 위에 ' }, { kind: 'blank', blankId: 'sjl-w11-b1a-b', acceptedAnswers: ['책'], size: 'm' }, { kind: 'text', text: '이 있어요.' }] }] }],
              },
            },
            {
              partId: 'reply', kind: 'exercise-choice', prompt: '이어질 말을 고르세요.',
              payload: {
                items: [{ itemId: 'sjl-w11-r1', lines: [{ lineId: 'sjl-w11-r1a', speaker: '가', text: '무엇을 찾아요?' }, { lineId: 'sjl-w11-r1b', speaker: '나', text: '{{blank}}.' }], options: [{ optionId: 'sjl-w11-o1', label: '① 공책을 찾아요.' }, { optionId: 'sjl-w11-o2', label: '② 가방을 찾아요.' }, { optionId: 'sjl-w11-o3', label: '③ 지도를 찾아요.' }, { optionId: 'sjl-w11-o4', label: '④ 시계를 찾아요.' }], correctOptionIds: ['sjl-w11-o1'] }],
              },
            },
          ],
        },
      },
    ],
  },
  {
    pageId: 'sj-lay-12',
    pageOrder: 12,
    pageLabel: '112',
    side: 'right',
    pageKind: 'reading',
    blocks: [
      {
        blockId: 'sjl-w12-gl', kind: 'exercise-fill', appearance: 'sj-grid-line', exerciseVersion: 1,
        payload: {
          prompt: '1. 알맞은 말을 쓰세요.', surface: 'sj-char-grid',
          items: [{ itemId: 'sjl-w12-gl1', assetId: 'wide', lines: [{ lineId: 'sjl-w12-gl1a', segments: [{ kind: 'text', text: '오늘 ' }, { kind: 'blank', blankId: 'sjl-w12-gl1a-b', acceptedAnswers: ['도서관'], size: 'm' }, { kind: 'text', text: '에 가요.' }] }] }],
        },
      },
      {
        blockId: 'sjl-w12-gp', kind: 'exercise-fill', appearance: 'sj-gray-panel', exerciseVersion: 1,
        payload: {
          prompt: '2. 알맞은 것을 고르세요.', columns: 2, wordBank: ['맑아요', '따뜻해요'],
          items: [
            { itemId: 'sjl-w12-gp0', isContext: true, segments: [{ kind: 'text', text: '오늘 날씨가 어때요?' }] },
            { itemId: 'sjl-w12-gp1', assetId: 'wide', segments: [{ kind: 'text', text: '하늘이 ' }, { kind: 'blank', blankId: 'sjl-w12-gp1-b', acceptedAnswers: ['맑아요'], size: 'm' }, { kind: 'text', text: '.' }] },
            { itemId: 'sjl-w12-gp2', assetId: 'wide', segments: [{ kind: 'text', text: '바람이 ' }, { kind: 'blank', blankId: 'sjl-w12-gp2-b', acceptedAnswers: ['따뜻해요'], size: 'm' }, { kind: 'text', text: '.' }] },
          ],
        },
      },
      {
        blockId: 'sjl-w12-pa', kind: 'exercise-fill', appearance: 'sj-picture-answer', exerciseVersion: 1,
        payload: {
          prompt: '3. 단어를 쓰세요.', wordBank: ['사과', '포도'],
          items: [{ itemId: 'sjl-w12-pa1', sourceLabel: '1)', assetId: 'thumb', acceptedAnswers: ['사과'] }, { itemId: 'sjl-w12-pa2', sourceLabel: '2)', assetId: 'thumb', acceptedAnswers: ['포도'] }],
        },
      },
    ],
  },
  {
    pageId: 'sj-lay-13',
    pageOrder: 13,
    pageLabel: '113',
    side: 'right',
    pageKind: 'reading',
    blocks: [
      {
        blockId: 'sjl-w13-chain', kind: 'exercise-set', appearance: 'sj-match-chain', exerciseVersion: 1,
        payload: {
          prompt: '1. 알맞은 것을 연결하세요.',
          parts: [
            { partId: 'icon', kind: 'exercise-match', payload: { leftItems: [{ itemId: 'sjl-c-l1', sourceLabel: '1)', label: '아침' }, { itemId: 'sjl-c-l2', sourceLabel: '2)', label: '저녁' }], rightOptions: [{ optionId: 'sjl-c-m1', label: '① 해', labelHidden: true, assetId: 'thumb', alt: '해' }, { optionId: 'sjl-c-m2', label: '② 달', labelHidden: true, assetId: 'thumb', alt: '달' }], pairs: [{ itemId: 'sjl-c-l1', optionId: 'sjl-c-m1' }, { itemId: 'sjl-c-l2', optionId: 'sjl-c-m2' }] } },
            { partId: 'sent', kind: 'exercise-match', payload: { leftItems: [{ itemId: 'sjl-c-n1', sourceLabel: '①', label: '해', labelHidden: true, assetId: 'thumb', alt: '해' }, { itemId: 'sjl-c-n2', sourceLabel: '②', label: '달', labelHidden: true, assetId: 'thumb', alt: '달' }], rightOptions: [{ optionId: 'sjl-c-r1', label: '㉠ 밝아요' }, { optionId: 'sjl-c-r2', label: '㉡ 어두워요' }], pairs: [{ itemId: 'sjl-c-n1', optionId: 'sjl-c-r1' }, { itemId: 'sjl-c-n2', optionId: 'sjl-c-r2' }] } },
          ],
        },
      },
      {
        blockId: 'sjl-w13-oxc', kind: 'exercise-choice', appearance: 'sj-ox-cards', exerciseVersion: 1,
        payload: {
          prompt: '2. 있으면 ○, 없으면 × 하세요.',
          items: [
            { itemId: 'sjl-w13-o1', assetId: 'thumb', alt: '연필', choiceLayout: 'row', options: [{ optionId: 'sjl-w13-o1-o', label: '○' }, { optionId: 'sjl-w13-o1-x', label: '×' }], correctOptionIds: ['sjl-w13-o1-o'] },
            { itemId: 'sjl-w13-o2', assetId: 'thumb', alt: '가방', choiceLayout: 'row', options: [{ optionId: 'sjl-w13-o2-o', label: '○' }, { optionId: 'sjl-w13-o2-x', label: '×' }], correctOptionIds: ['sjl-w13-o2-x'] },
            { itemId: 'sjl-w13-o3', assetId: 'thumb', alt: '시계', choiceLayout: 'row', options: [{ optionId: 'sjl-w13-o3-o', label: '○' }, { optionId: 'sjl-w13-o3-x', label: '×' }], correctOptionIds: ['sjl-w13-o3-o'] },
          ],
        },
      },
      {
        blockId: 'sjl-w13-txt', kind: 'exercise-choice', appearance: 'sj-text-options', exerciseVersion: 1,
        payload: {
          prompt: '3. 알맞은 것을 고르세요.',
          items: [{ itemId: 'sjl-w13-t1', assetId: 'wide', options: [{ optionId: 't1', label: '① 공원이 넓어요.' }, { optionId: 't2', label: '② 서점이 가까워요.' }], correctOptionIds: ['t1'] }],
        },
      },
    ],
  },
  {
    pageId: 'sj-lay-14',
    pageOrder: 14,
    pageLabel: '114',
    side: 'left',
    pageKind: 'review',
    blocks: [
      { blockId: 'sjl-w14-title', kind: 'section-heading', appearance: 'sj-review-title', payload: { badge: '1~5과', title: '종합문제', level: 2 } },
      {
        blockId: 'sjl-w14-r1', kind: 'exercise-choice', exerciseVersion: 1, frame: { frameId: 'sjl-w14-f', kind: 'sj-review-sheet', column: 1 },
        payload: {
          prompt: '[1~2] 빈칸에 알맞은 것을 고르세요.',
          items: [
            { itemId: 'sjl-w14-s1', given: true, prompt: '공원에서 ___해요.', options: [{ optionId: 's1', label: '① 산책' }, { optionId: 's2', label: '② 구름' }, { optionId: 's3', label: '③ 하늘' }, { optionId: 's4', label: '④ 나무' }], correctOptionIds: ['s1'] },
            { itemId: 'sjl-w14-q1', sourceLabel: '1', prompt: '가: 어디에 가요?\n나: ___에 가요.', options: [{ optionId: 'q1-1', label: '① 서점' }, { optionId: 'q1-2', label: '② 구름' }, { optionId: 'q1-3', label: '③ 바람' }, { optionId: 'q1-4', label: '④ 별빛' }], correctOptionIds: ['q1-1'] },
          ],
        },
      },
      {
        blockId: 'sjl-w14-r2', kind: 'exercise-choice', exerciseVersion: 1, frame: { frameId: 'sjl-w14-f', kind: 'sj-review-sheet', column: 2 },
        payload: {
          prompt: '[3~4] 알맞은 것을 고르세요.',
          items: [
            { itemId: 'sjl-w14-q2', sourceLabel: '2', prompt: '오늘 날씨가 ___.', options: [{ optionId: 'q2-1', label: '① 맑아요' }, { optionId: 'q2-2', label: '② 읽어요' }, { optionId: 'q2-3', label: '③ 걸어요' }, { optionId: 'q2-4', label: '④ 써요' }], correctOptionIds: ['q2-1'] },
          ],
        },
      },
    ],
  },
]
