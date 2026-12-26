import type { EbookChapterDocument } from '../src/core/schema/index.ts'

export const SEJONG_PROBE_SECRET_KO = '화자갑: 달마을 역은 어디입니까?\n화자을: 별다리 옆에 있습니다.'
export const SEJONG_PROBE_SECRET_VI = 'Người A: Ga Làng Trăng ở đâu?\nNgười B: Ở cạnh cầu Sao.'

export const SEJONG_1_PROBE_DOCUMENT: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'sejong/1',
  chapterAccent: 'primary',
  runningFooter: {
    left: '99과 · 별마을 산책',
    right: '샘플 한국어 교재 1',
  },
  pages: [
    {
      pageId: 'sjp-01',
      pageOrder: 1,
      pageLabel: '101',
      side: 'right',
      pageKind: 'chapter-opener',
      blocks: [
        {
          blockId: 'sjp-open-h1',
          kind: 'section-heading',
          payload: { badge: '99과', title: '별마을 산책', level: 1 },
        },
        {
          blockId: 'sjp-open-art',
          kind: 'illustration',
          payload: { assetId: 'probe-opener-art', alt: '별마을 풍경 삽화' },
        },
        {
          blockId: 'sjp-open-goal',
          kind: 'example-box',
          appearance: 'sj-opener-list',
          frame: { frameId: 'sjp-open-cols', kind: 'sj-plain', label: '학습 목표', column: 1 },
          payload: {
            label: '학습 목표',
            lines: [
              { lineId: 'sjp-og1', text: '별마을 위치를 묻고 답할 수 있다.' },
              { lineId: 'sjp-og2', text: '달빛 산책 계획을 말할 수 있다.' },
            ],
          },
        },
        {
          blockId: 'sjp-open-mascot',
          kind: 'illustration',
          appearance: 'sj-mascot',
          frame: { frameId: 'sjp-open-cols', kind: 'sj-plain', label: '학습 목표', column: 2 },
          payload: { assetId: 'probe-think-mascot', alt: '생각 열기 마스코트' },
        },
        {
          blockId: 'sjp-open-think',
          kind: 'example-box',
          appearance: 'sj-think',
          frame: { frameId: 'sjp-open-cols', kind: 'sj-plain', label: '학습 목표', column: 2 },
          payload: {
            label: '생각 열기',
            lines: [
              { lineId: 'sjp-ot1', text: '좋아하는 산책 길은 어디입니까?' },
              { lineId: 'sjp-ot2', text: '저녁 하늘을 자주 봅니까?' },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sjp-02',
      pageOrder: 2,
      pageLabel: '102',
      side: 'left',
      pageKind: 'vocab',
      blocks: [
        {
          blockId: 'sjp-v-mascot',
          kind: 'illustration',
          appearance: 'sj-mascot',
          frame: { frameId: 'sjp-v-hdr', kind: 'sj-band', label: '어휘와 표현' },
          payload: { assetId: 'probe-mascot-p1', alt: '단원 마스코트' },
        },
        {
          blockId: 'sjp-v-band',
          kind: 'section-heading',
          appearance: 'sj-part-band',
          frame: { frameId: 'sjp-v-hdr', kind: 'sj-band', label: '어휘와 표현' },
          payload: { title: '어휘와 표현', level: 2 },
        },
        {
          blockId: 'sjp-v-tab1',
          kind: 'section-heading',
          appearance: 'sj-topic-tab',
          frame: { frameId: 'sjp-f-topic1', kind: 'sj-topic-card', label: '장소' },
          payload: { title: '장소', level: 3 },
        },
        {
          blockId: 'sjp-vg1',
          kind: 'vocab-grid',
          appearance: 'sj-vocab-rows',
          frame: { frameId: 'sjp-f-topic1', kind: 'sj-topic-card', label: '장소' },
          payload: {
            columns: 1,
            entries: [{ vocabId: 'sjp-v1', term: '별나라', flagCode: 'kr' }],
          },
        },
        {
          blockId: 'sjp-vex1',
          kind: 'example-box',
          appearance: 'sj-vocab-rows',
          frame: { frameId: 'sjp-f-topic1', kind: 'sj-topic-card', label: '장소' },
          payload: {
            lines: [{ lineId: 'sjp-vl1', text: '우리는 **별나라**로 여행합니다.' }],
          },
        },
        {
          blockId: 'sjp-vg2',
          kind: 'vocab-grid',
          appearance: 'sj-vocab-rows',
          frame: { frameId: 'sjp-f-topic1', kind: 'sj-topic-card', label: '장소' },
          payload: {
            columns: 1,
            entries: [{ vocabId: 'sjp-v2', term: '달호수', assetId: 'probe-lake' }],
          },
        },
        {
          blockId: 'sjp-vex2',
          kind: 'example-box',
          appearance: 'sj-vocab-rows',
          frame: { frameId: 'sjp-f-topic1', kind: 'sj-topic-card', label: '장소' },
          payload: {
            lines: [{ lineId: 'sjp-vl2', text: '**달호수**가 아주 맑습니다.' }],
          },
        },
      ],
    },
    {
      pageId: 'sjp-03',
      pageOrder: 3,
      pageLabel: '103',
      side: 'right',
      pageKind: 'vocab',
      blocks: [
        {
          blockId: 'sjp-expr-tab',
          kind: 'section-heading',
          appearance: 'sj-topic-tab',
          frame: { frameId: 'sjp-f-expr', kind: 'sj-topic-card', label: '인사 표현' },
          payload: { title: '인사 표현', level: 3 },
        },
        {
          blockId: 'sjp-expr-box',
          kind: 'example-box',
          appearance: 'sj-expression',
          frame: { frameId: 'sjp-f-expr', kind: 'sj-topic-card', label: '인사 표현' },
          payload: {
            lines: [
              {
                lineId: 'sjp-el1',
                text: '**반갑습니다.**\n오늘 처음 만났습니다.',
                assetId: 'probe-greet',
                alt: '두 사람이 반갑게 인사하는 장면',
              },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sjp-04',
      pageOrder: 4,
      pageLabel: '104',
      side: 'left',
      pageKind: 'grammar',
      blocks: [
        {
          blockId: 'sjp-g-band',
          kind: 'section-heading',
          appearance: 'sj-part-band',
          payload: { title: '문법 탐구', level: 2 },
        },
        {
          blockId: 'sjp-g-tab',
          kind: 'section-heading',
          appearance: 'sj-grammar-tab',
          frame: { frameId: 'sjp-f-gram', kind: 'sj-grammar-card', label: '-(으)로' },
          payload: { title: '-(으)로', level: 3 },
        },
        {
          blockId: 'sjp-g-scene',
          kind: 'example-box',
          appearance: 'sj-grammar-scene',
          frame: { frameId: 'sjp-f-gram', kind: 'sj-grammar-card', label: '-(으)로' },
          payload: {
            lines: [
              {
                lineId: 'sjp-gsl1',
                text: '기차가 **남쪽**으로 갑니다.',
                assetId: 'probe-train',
                alt: '남쪽으로 향하는 기차 그림',
              },
            ],
          },
        },
        {
          blockId: 'sjp-g-mean',
          kind: 'page-note',
          appearance: 'sj-meaning',
          frame: { frameId: 'sjp-f-gram', kind: 'sj-grammar-card', label: '-(으)로' },
          payload: { tone: 'info', title: '의미', body: '이동하는 방향을 나타냅니다.' },
        },
        {
          blockId: 'sjp-g-form',
          kind: 'page-note',
          appearance: 'sj-form',
          frame: { frameId: 'sjp-f-gram', kind: 'sj-grammar-card', label: '-(으)로' },
          payload: { tone: 'info', title: '형태', body: '**명사 + (으)로**' },
        },
        {
          blockId: 'sjp-g-table',
          kind: 'cue-table',
          appearance: 'sj-form-table',
          frame: { frameId: 'sjp-f-gram', kind: 'sj-grammar-card', label: '-(으)로' },
          payload: {
            rowHeader: true,
            headerHidden: true,
            headers: ['구분', '명사', '결합형'],
            rows: [
              { lineId: 'sjp-gt1', cells: ['받침 O', '남쪽', '남쪽**으로**'] },
              { lineId: 'sjp-gt2', cells: ['받침 X', '바다', '바다**로**'] },
            ],
          },
        },
        {
          blockId: 'sjp-p-tab',
          kind: 'section-heading',
          appearance: 'sj-practice-tab',
          payload: { title: '연습 I', level: 3 },
        },
        {
          blockId: 'sjp-p-fill',
          kind: 'exercise-fill',
          exerciseVersion: 1,
          payload: {
            prompt: '빈칸을 채우세요.',
            layout: 'dialogue',
            items: [
              {
                itemId: 'sjp-pf1',
                lines: [
                  {
                    lineId: 'sjp-pfl1',
                    speaker: '갑',
                    segments: [
                      { kind: 'text', text: '어디' },
                      { kind: 'blank', blankId: 'sjp-pfb1', acceptedAnswers: ['로'] },
                      { kind: 'text', text: ' 갑니까?' },
                    ],
                  },
                  {
                    lineId: 'sjp-pfl2',
                    speaker: '을',
                    segments: [
                      { kind: 'text', text: '숲' },
                      { kind: 'blank', blankId: 'sjp-pfb2', acceptedAnswers: ['으로'] },
                      { kind: 'text', text: ' 갑니다.' },
                    ],
                  },
                ],
              },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sjp-05',
      pageOrder: 5,
      pageLabel: '105',
      side: 'right',
      pageKind: 'practice',
      blocks: [
        {
          blockId: 'sjp-pr-match',
          kind: 'exercise-match',
          exerciseVersion: 1,
          payload: {
            prompt: '알맞은 짝을 연결하세요.',
            leftItems: [
              { itemId: 'sjp-ml1', label: '산' },
              { itemId: 'sjp-ml2', label: '강' },
            ],
            rightOptions: [
              { optionId: 'sjp-mr1', label: '① 높은 곳', flagCode: 'kr' },
              { optionId: 'sjp-mr2', label: '② 흐르는 물', flagCode: 'vn' },
            ],
            pairs: [
              { itemId: 'sjp-ml1', optionId: 'sjp-mr1' },
              { itemId: 'sjp-ml2', optionId: 'sjp-mr2' },
            ],
          },
        },
        {
          blockId: 'sjp-pr-bank',
          kind: 'exercise-fill',
          appearance: 'sj-picture-cards',
          exerciseVersion: 1,
          payload: {
            prompt: '보기에서 골라 쓰세요.',
            wordBank: ['하늘', '구름', '바람'],
            columns: 2,
            items: [
              {
                itemId: 'sjp-pb1',
                assetId: 'probe-lake',
                segments: [
                  { kind: 'text', text: '파란 ' },
                  { kind: 'blank', blankId: 'sjp-pbb1', acceptedAnswers: ['하늘'] },
                  { kind: 'text', text: '을 봅니다.' },
                ],
              },
              {
                itemId: 'sjp-pb2',
                assetId: 'probe-train',
                segments: [
                  { kind: 'text', text: '시원한 ' },
                  {
                    kind: 'choice',
                    choiceId: 'sjp-pc1',
                    options: [
                      { optionId: 'a', label: '바람이' },
                      { optionId: 'b', label: '바람은' },
                    ],
                    correctOptionId: 'a',
                  },
                  { kind: 'text', text: ' 붑니다.' },
                ],
              },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sjp-06',
      pageOrder: 6,
      pageLabel: '106',
      side: 'left',
      pageKind: 'listening',
      blocks: [
        {
          blockId: 'sjp-l-band',
          kind: 'section-heading',
          appearance: 'sj-part-band',
          payload: { title: '듣고 말하기', level: 2 },
        },
        {
          blockId: 'sjp-l-warm',
          kind: 'example-box',
          appearance: 'sj-warmup',
          payload: {
            label: '질문을 읽고 이야기해 보세요.',
            lines: [
              { lineId: 'sjp-lw1', text: '주로 무엇을 타고 이동합니까?' },
              { lineId: 'sjp-lw2', text: '집 근처에 역이 있습니까?' },
            ],
          },
        },
        {
          blockId: 'sjp-l-inst',
          kind: 'page-note',
          appearance: 'sj-instruction',
          payload: { tone: 'info', body: '두 사람의 안내 대화를 잘 들으세요.' },
        },
        {
          blockId: 'sjp-l-scene',
          kind: 'example-box',
          appearance: 'sj-listening-scene',
          payload: {
            lines: [
              {
                lineId: 'sjp-ls1',
                text: '실례합니다, 역이 어디예요?',
                role: 'callout',
                assetId: 'probe-street',
                alt: '길 안내 장면 삽화',
              },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sjp-07',
      pageOrder: 7,
      pageLabel: '107',
      side: 'right',
      pageKind: 'listening',
      studyGuideMode: 'after-check',
      blocks: [
        {
          blockId: 'sjp-bank',
          kind: 'illustration-gallery',
          payload: {
            columns: 2,
            items: [
              { itemId: 'sjp-bi1', assetId: 'probe-loc-a', alt: '다리 그림', caption: '별다리' },
              { itemId: 'sjp-bi2', assetId: 'probe-loc-b', alt: '역 그림', caption: '달역' },
            ],
          },
        },
        {
          blockId: 'sjp-listen',
          kind: 'exercise-set',
          exerciseVersion: 1,
          payload: {
            prompt: '잘 듣고 물음에 답하세요.',
            audioCue: {
              cueId: 'sjp-cue-01',
              trackKey: 'probe-track-01',
              label: 'Track 99',
              assetId: null,
              transcriptFallback: SEJONG_PROBE_SECRET_KO,
            },
            parts: [
              {
                partId: 'm1',
                kind: 'exercise-match',
                prompt: '알맞은 장소를 연결하세요.',
                payload: {
                  leftItems: [
                    { itemId: 'lm1', label: '화자갑' },
                    { itemId: 'lm2', label: '화자을' },
                  ],
                  rightOptions: [
                    { optionId: 'rm1', label: '달역' },
                    { optionId: 'rm2', label: '별다리' },
                  ],
                  pairs: [
                    { itemId: 'lm1', optionId: 'rm1' },
                    { itemId: 'lm2', optionId: 'rm2' },
                  ],
                },
              },
              {
                partId: 'f1',
                kind: 'exercise-fill',
                prompt: '알맞은 단어를 쓰세요.',
                payload: {
                  materialBlockIds: ['sjp-bank'],
                  items: [
                    { itemId: 'lf1', promptBefore: '역 이름:', acceptedAnswers: ['달역'] },
                    { itemId: 'lf2', promptBefore: '다리 이름:', acceptedAnswers: ['별다리'] },
                  ],
                },
              },
              {
                partId: 'c1',
                kind: 'exercise-fill',
                prompt: '알맞은 표현을 고르세요.',
                payload: {
                  items: [
                    {
                      itemId: 'lc-item',
                      segments: [
                        { kind: 'text', text: '역은 다리 ' },
                        {
                          kind: 'choice',
                          choiceId: 'lc1',
                          options: [
                            { optionId: 'near', label: '옆에' },
                            { optionId: 'far', label: '뒤에' },
                          ],
                          correctOptionId: 'near',
                        },
                        { kind: 'text', text: ' 있습니다.' },
                      ],
                    },
                  ],
                },
              },
            ],
          },
        },
        {
          blockId: 'sjp-script',
          kind: 'page-note',
          appearance: 'sj-transcript',
          fallbackText: '듣기 대본은 정답을 확인한 후에 볼 수 있습니다.',
          payload: {
            tone: 'info',
            title: '듣기 대본',
            body: SEJONG_PROBE_SECRET_KO,
          },
        },
      ],
    },
    {
      pageId: 'sjp-08',
      pageOrder: 8,
      pageLabel: '108',
      side: 'left',
      pageKind: 'reading',
      blocks: [
        {
          blockId: 'sjp-r-band',
          kind: 'section-heading',
          appearance: 'sj-part-band',
          payload: { title: '읽고 쓰기', level: 2 },
        },
        {
          blockId: 'sjp-r-inst',
          kind: 'page-note',
          appearance: 'sj-instruction',
          payload: { tone: 'info', body: '글을 읽고 내용을 파악하세요.' },
        },
        {
          blockId: 'sjp-r-art',
          kind: 'illustration',
          frame: { frameId: 'sjp-f-read', kind: 'sj-reading-panel', label: '읽기 본문' },
          payload: { assetId: 'probe-read', alt: '읽기 본문 삽화' },
        },
        {
          blockId: 'sjp-r-pass',
          kind: 'reading-passage',
          frame: { frameId: 'sjp-f-read', kind: 'sj-reading-panel', label: '읽기 본문' },
          payload: {
            paragraphs: [
              { lineId: 'sjp-rp1', text: '달마을은 산과 강이 어우러진 곳입니다.' },
              { lineId: 'sjp-rp2', text: 'KTX' },
            ],
          },
        },
        {
          blockId: 'sjp-r-gloss',
          kind: 'glossary-box',
          payload: {
            entries: [
              { vocabId: 'sjp-gv1', term: '어우러지다' },
              { vocabId: 'sjp-gv2', term: '산책' },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sjp-09',
      pageOrder: 9,
      pageLabel: '109',
      side: 'right',
      pageKind: 'reading',
      blocks: [
        {
          blockId: 'sjp-grid-fill',
          kind: 'exercise-fill',
          exerciseVersion: 1,
          payload: {
            prompt: '글을 읽고 빈칸에 답을 쓰세요.',
            surface: 'sj-char-grid',
            items: [
              {
                itemId: 'sjp-gf1',
                flagCode: 'kr',
                prompt: '마을 이름은 무엇입니까?',
                ignoreWhitespace: true,
                segments: [
                  { kind: 'blank', blankId: 'sjp-gfb-given', given: true, acceptedAnswers: ['여기는'] },
                  { kind: 'text', text: ' ' },
                  { kind: 'blank', blankId: 'sjp-gfb1', size: 'xs', acceptedAnswers: ['달마을'] },
                  { kind: 'text', text: '입니다.' },
                ],
              },
            ],
          },
        },
        {
          blockId: 'sjp-ox-q',
          kind: 'exercise-choice',
          appearance: 'sj-ox',
          exerciseVersion: 1,
          payload: {
            prompt: '맞으면 O, 틀리면 X를 고르세요.',
            items: [
              {
                itemId: 'sjp-ox1',
                prompt: '달마을에는 강이 있습니다.',
                choiceLayout: 'row',
                options: [
                  { optionId: 'o', label: 'O' },
                  { optionId: 'x', label: 'X' },
                ],
                correctOptionIds: ['o'],
              },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sjp-10',
      pageOrder: 10,
      pageLabel: '110',
      side: 'left',
      pageKind: 'task',
      blocks: [
        {
          blockId: 'sjp-t-band',
          kind: 'section-heading',
          appearance: 'sj-part-band',
          payload: { title: '말하기·쓰기 과제', level: 2 },
        },
        {
          blockId: 'sjp-t-spk-tab',
          kind: 'section-heading',
          appearance: 'sj-task-tab',
          frame: { frameId: 'sjp-f-task1', kind: 'sj-task-card', label: '말하기' },
          payload: { title: '말하기', level: 3 },
        },
        {
          blockId: 'sjp-t-phone',
          kind: 'speaking-drill',
          frame: { frameId: 'sjp-f-task1', kind: 'sj-task-card', label: '말하기' },
          payload: {
            variant: 'sj-phone',
            prompt: '질문에 맞게 대답하세요.',
            modelLines: [
              { lineId: 'sjp-sp1', text: '어디로 산책을 갑니까?' },
              { lineId: 'sjp-sp2', text: '대답하세요.' },
            ],
          },
        },
        {
          blockId: 'sjp-t-wrt-tab',
          kind: 'section-heading',
          appearance: 'sj-task-tab',
          frame: { frameId: 'sjp-f-task2', kind: 'sj-task-card', label: '쓰기' },
          payload: { title: '쓰기', level: 3 },
        },
        {
          blockId: 'sjp-t-model',
          kind: 'example-box',
          appearance: 'sj-model',
          frame: { frameId: 'sjp-f-task2', kind: 'sj-task-card', label: '쓰기' },
          payload: {
            label: '보기',
            variant: 'bogi',
            lines: [
              {
                lineId: 'sjp-tm1',
                text: '저는 달마을을 좋아합니다.',
                assetId: 'probe-model',
                alt: '산책길 모범 그림',
              },
            ],
          },
        },
        {
          blockId: 'sjp-t-write',
          kind: 'exercise-write',
          appearance: 'sj-unnumbered',
          exerciseVersion: 1,
          frame: { frameId: 'sjp-f-task2', kind: 'sj-task-card', label: '쓰기' },
          payload: {
            prompt: '보기와 같이 소개 글을 쓰세요.',
            surface: 'notebook',
            materialBlockIds: ['sjp-t-model'],
            items: [{ itemId: 'sjp-tw1' }],
          },
        },
      ],
    },
  ],
}

export const SEJONG_1_REVIEW_PROBE_DOCUMENT: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'sejong/1',
  chapterAccent: 'secondary',
  runningFooter: {
    left: '종합 문제 9',
    right: '샘플 한국어 교재 1',
  },
  pages: [
    {
      pageId: 'sjr-01',
      pageOrder: 1,
      pageLabel: '181',
      side: 'right',
      pageKind: 'chapter-opener',
      studyGuideMode: 'after-check',
      blocks: [
        {
          blockId: 'sjr-h1',
          kind: 'section-heading',
          appearance: 'sj-review-title',
          payload: { badge: '초급 9 · 91과~95과', title: '종합문제', level: 1 },
        },
        {
          blockId: 'sjr-c1',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          frame: { frameId: 'sjr-f1', kind: 'sj-review-sheet', label: '종합문제 1', column: 1 },
          payload: {
            prompt: '[1~2] 빈칸에 알맞은 것을 고르세요.',
            items: [
              {
                itemId: 'sjr-sample1',
                given: true,
                prompt: '하늘에 ___가 뜹니다.',
                options: [
                  { optionId: 'so1', label: '① 별' },
                  { optionId: 'so2', label: '② 책' },
                  { optionId: 'so3', label: '③ 문' },
                  { optionId: 'so4', label: '④ 배' },
                ],
                correctOptionIds: ['so1'],
              },
              {
                itemId: 'sjr-q1',
                sourceLabel: '1',
                prompt: '시원한 ___이 붑니다.',
                options: [
                  { optionId: 'q1o1', label: '① 바람' },
                  { optionId: 'q1o2', label: '② 돌' },
                  { optionId: 'q1o3', label: '③ 집' },
                  { optionId: 'q1o4', label: '④ 길' },
                ],
                correctOptionIds: ['q1o1'],
              },
            ],
          },
        },
        {
          blockId: 'sjr-c2',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          frame: { frameId: 'sjr-f1', kind: 'sj-review-sheet', label: '종합문제 1', column: 2 },
          payload: {
            prompt: '[3~4] 알맞은 말을 고르세요.',
            items: [
              {
                itemId: 'sjr-q3',
                sourceLabel: '3',
                prompt: '호수 물이 ___ .',
                options: [
                  { optionId: 'q3o1', label: '① 맑습니다' },
                  { optionId: 'q3o2', label: '② 닫습니다' },
                  { optionId: 'q3o3', label: '③ 씁니다' },
                  { optionId: 'q3o4', label: '④ 듭니다' },
                ],
                correctOptionIds: ['q3o1'],
              },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sjr-02',
      pageOrder: 2,
      pageLabel: '182',
      side: 'left',
      pageKind: 'review',
      studyGuideMode: 'after-check',
      blocks: [
        {
          blockId: 'sjr-c3',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          frame: { frameId: 'sjr-f2', kind: 'sj-review-sheet', label: '종합문제 2', column: 1, continued: true },
          payload: {
            continuedPrompt: true,
            items: [
              {
                itemId: 'sjr-q5',
                sourceLabel: '5',
                prompt: '기차가 남쪽___ 갑니다.',
                options: [
                  { optionId: 'q5o1', label: '① 으로' },
                  { optionId: 'q5o2', label: '② 에서' },
                  { optionId: 'q5o3', label: '③ 도' },
                  { optionId: 'q5o4', label: '④ 만' },
                ],
                correctOptionIds: ['q5o1'],
              },
            ],
          },
        },
        {
          blockId: 'sjr-c4',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          frame: { frameId: 'sjr-f2', kind: 'sj-review-sheet', label: '종합문제 2', column: 2, continued: true },
          payload: {
            prompt: '[6] 무엇에 대한 이야기예요?',
            items: [
              {
                itemId: 'sjr-q6',
                sourceLabel: '6',
                lines: [{ lineId: 'sjr-l6', text: '달마을에 호수와 숲이 있습니다.' }],
                options: [
                  { optionId: 'q6o1', label: '① 자연' },
                  { optionId: 'q6o2', label: '② 운동' },
                  { optionId: 'q6o3', label: '③ 음식' },
                  { optionId: 'q6o4', label: '④ 시간' },
                ],
                correctOptionIds: ['q6o1'],
              },
            ],
          },
        },
      ],
    },
  ],
}

export const SEJONG_1_PROBE_TRANSLATIONS_VI: Readonly<Record<string, string>> = {
  'chapter:title': 'Dạo bước ở Làng Sao',
  'block:sjp-open-h1': 'Dạo bước ở Làng Sao',
  'badge:sjp-open-h1': 'Bài 99',
  'label:sjp-open-goal': 'Mục tiêu bài học',
  'line:sjp-og1': 'Có thể hỏi và trả lời vị trí Làng Sao.',
  'line:sjp-og2': 'Có thể nói về kế hoạch đi dạo dưới ánh trăng.',
  'label:sjp-open-think': 'Gợi mở suy nghĩ',
  'line:sjp-ot1': 'Con đường đi dạo bạn thích ở đâu?',
  'line:sjp-ot2': 'Bạn có thường ngắm bầu trời buổi tối không?',
  'block:sjp-v-band': 'Từ vựng và biểu đạt',
  'block:sjp-v-tab1': 'Địa điểm',
  'vocab:sjp-v1': 'Xứ sở Sao',
  'line:sjp-vl1': 'Chúng tôi du lịch tới Xứ sở Sao.',
  'vocab:sjp-v2': 'Hồ Trăng',
  'line:sjp-vl2': 'Hồ Trăng rất trong.',
  'block:sjp-expr-tab': 'Cách chào hỏi',
  'line:sjp-el1': 'Rất vui được gặp.\nHôm nay gặp nhau lần đầu.',
  'block:sjp-g-band': 'Tìm hiểu ngữ pháp',
  'block:sjp-g-tab': 'Chỉ phương hướng',
  'line:sjp-gsl1': 'Đoàn tàu đi về phía nam.',
  'block:sjp-g-mean': 'Ý nghĩa',
  'note:sjp-g-mean': 'Biểu thị phương hướng di chuyển.',
  'block:sjp-g-form': 'Cấu trúc',
  'note:sjp-g-form': 'Danh từ + (으)로',
  'line:sjp-gt1': 'Có phụ âm cuối: phía nam → về phía nam',
  'line:sjp-gt2': 'Không có phụ âm cuối: biển → về phía biển',
  'block:sjp-p-tab': 'Luyện tập I',
  'prompt:sjp-p-fill': 'Hoàn thành chỗ trống.',
  'line:sjp-pfl1': 'Đi về ___?',
  'line:sjp-pfl2': 'Đi về ___ khu rừng.',
  'prompt:sjp-pr-match': 'Nối cặp phù hợp.',
  'item:sjp-ml1': 'Núi',
  'item:sjp-ml2': 'Sông',
  'prompt:sjp-pr-bank': 'Chọn từ trong khung để điền.',
  'item:sjp-pb1': 'Ngắm bầu trời xanh.',
  'item:sjp-pb2': 'Cơn gió mát thổi qua.',
  'block:sjp-l-band': 'Nghe và Nói',
  'label:sjp-l-warm': 'Đọc câu hỏi và thảo luận.',
  'line:sjp-lw1': 'Bạn thường di chuyển bằng gì?',
  'line:sjp-lw2': 'Gần nhà bạn có nhà ga không?',
  'note:sjp-l-inst': 'Hãy nghe kỹ đoạn hội thoại chỉ đường.',
  'line:sjp-ls1': 'Xin lỗi, nhà ga ở đâu ạ?',
  'item:sjp-bi1': 'Cầu Sao',
  'item:sjp-bi2': 'Ga Trăng',
  'prompt:sjp-listen': 'Nghe kỹ và trả lời câu hỏi.',
  'partPrompt:sjp-listen:m1': 'Nối đúng địa điểm.',
  'partPrompt:sjp-listen:f1': 'Viết từ đúng.',
  'partPrompt:sjp-listen:c1': 'Chọn cách diễn đạt đúng.',
  'block:sjp-script': 'Lời thoại bài nghe',
  'note:sjp-script': SEJONG_PROBE_SECRET_VI,
  'block:sjp-r-band': 'Đọc và Viết',
  'note:sjp-r-inst': 'Đọc đoạn văn và nắm ý chính.',
  'line:sjp-rp1': 'Làng Trăng là nơi hòa quyện núi và sông.',
  'line:sjp-rp2': 'KTX',
  'vocab:sjp-gv1': 'hòa quyện',
  'vocab:sjp-gv2': 'đi dạo',
  'prompt:sjp-grid-fill': 'Đọc đoạn văn và viết vào ô trống.',
  'itemPrompt:sjp-grid-fill:sjp-gf1': 'Tên ngôi làng là gì?',
  'prompt:sjp-ox-q': 'Chọn O nếu đúng, X nếu sai.',
  'itemPrompt:sjp-ox-q:sjp-ox1': 'Ở Làng Trăng có dòng sông.',
  'block:sjp-t-band': 'Bài tập Nói và Viết',
  'block:sjp-t-spk-tab': 'Nói',
  'prompt:sjp-t-phone': 'Trả lời phù hợp với câu hỏi.',
  'line:sjp-sp1': 'Bạn đi dạo ở đâu?',
  'line:sjp-sp2': 'Hãy trả lời.',
  'block:sjp-t-wrt-tab': 'Viết',
  'label:sjp-t-model': 'Ví dụ',
  'line:sjp-tm1': 'Tôi thích Làng Trăng.',
  'prompt:sjp-t-write': 'Viết đoạn giới thiệu theo mẫu.',
  'block:sjr-h1': 'Luyện tập tổng hợp',
  'badge:sjr-h1': 'Sơ cấp 9 · Bài 91~95',
  'prompt:sjr-c1': '[1~2] Chọn đáp án đúng điền vào chỗ trống.',
  'prompt:sjr-c2': '[3~4] Chọn từ thích hợp.',
  'prompt:sjr-c4': '[6] Đoạn văn nói về điều gì?',
  'line:sjr-l6': 'Ở Làng Trăng có hồ và rừng.',
}
