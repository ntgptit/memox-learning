import type { EbookChapterDocument } from '../src/core/schema/index.ts'

const memberChart = (optionId: string, label: string, values: [number, number, number]) => ({
  optionId,
  label,
  chart: {
    chartType: 'bar' as const,
    title: '요리 동아리 회원 수',
    unit: '명',
    categories: [
      { categoryId: 'y1', label: '2023' },
      { categoryId: 'y2', label: '2024' },
      { categoryId: 'y3', label: '2025' },
    ],
    series: [{ seriesId: 'n', label: '회원', values }],
  },
})

export const TOPIK_RECIPE_SAMPLE_DOCUMENT: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'topik/topik-2-recipe',
  direction: 'ltr',
  pages: [
    {
      pageId: 'tr-p01-opener',
      pageOrder: 1,
      pageLabel: '',
      side: 'right',
      pageKind: 'chapter-opener',
      blocks: [
        { blockId: 'tr-b01-head', kind: 'section-heading', payload: { badge: '07', title: '그래프', subtitle: 'Biểu đồ · bản mẫu tự soạn', level: 1 } },
        { blockId: 'tr-b02-sec', kind: 'section-heading', payload: { badge: '1', title: '그래프 확인하기', subtitle: '읽기 [10]번 유형 · 그래프를 보고 내용이 같은 것 고르기', level: 2 } },
        { blockId: 'tr-b03-label', kind: 'section-heading', payload: { title: '읽기 10번 | 황금 레시피', level: 2 } },
        {
          blockId: 'tr-b04-recipe',
          kind: 'page-note',
          payload: {
            tone: 'tip',
            title: '황금 레시피',
            body: '① 그래프의 **제목과 단위**를 먼저 확인합니다.\n② 가장 큰 값과 가장 작은 값을 찾습니다.\n③ 선택지의 **늘었다 / 줄었다**를 그래프와 하나씩 비교합니다.',
          },
        },
        {
          blockId: 'tr-b05-example',
          kind: 'example-box',
          payload: {
            label: '〈그래프〉',
            lines: [
              { lineId: 'tr-l-ex1', text: '★ 글을 다 읽지 말고 그래프부터 확인합시다.' },
              { lineId: 'tr-l-ex2', text: '증가하다 = 늘다 / 감소하다 = 줄다' },
            ],
          },
        },
      ],
    },
    {
      pageId: 'tr-p02-reading',
      pageOrder: 2,
      pageLabel: '126',
      side: 'left',
      pageKind: 'exercise-page',
      blocks: [
        { blockId: 'tr-b06-label', kind: 'section-heading', payload: { title: '읽기 10번 | 기출 형식', subtitle: '그래프 보고 고르기', level: 2 } },
        {
          blockId: 'tr-b07-chart',
          kind: 'chart',
          fallbackText: '주말에 하는 요리: 혼자 52%, 가족과 31%, 친구와 17%',
          payload: {
            chartType: 'pie',
            title: '주말에 누구와 요리합니까?',
            unit: '%',
            categories: [
              { categoryId: 'alone', label: '혼자' },
              { categoryId: 'family', label: '가족과' },
              { categoryId: 'friend', label: '친구와' },
            ],
            series: [{ seriesId: 'share', label: '응답', values: [52, 31, 17] }],
            sourceNote: '자료: 가상 설문 (Dev Lab)',
          },
        },
        {
          blockId: 'tr-b08-read',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: '[1] 다음 그래프의 내용과 같은 것을 고르십시오.',
            items: [
              {
                itemId: 'tr-r1',
                options: [
                  { optionId: 'tr-r1-a', label: '① 친구와 요리하는 사람이 가장 많다.' },
                  { optionId: 'tr-r1-b', label: '② 혼자 요리하는 사람이 절반이 넘는다.' },
                  { optionId: 'tr-r1-c', label: '③ 가족과 요리하는 사람이 가장 적다.' },
                  { optionId: 'tr-r1-d', label: '④ 친구와 요리하는 사람이 가족과 하는 사람보다 많다.' },
                ],
                correctOptionIds: ['tr-r1-b'],
              },
            ],
          },
        },
        {
          blockId: 'tr-b09-haeseol',
          kind: 'page-note',
          payload: { tone: 'info', title: '해설', body: '정답은 ②번입니다. 혼자 요리하는 사람이 52%로 절반이 넘습니다.\n①은 가장 적고, ③은 두 번째로 많습니다.' },
        },
        { blockId: 'tr-b10-tip', kind: 'page-note', payload: { tone: 'culture', title: 'TIP', body: '퍼센트(%) 그래프는 "절반", "3분의 1" 같은 표현으로 바꿔 말하는 선택지가 많습니다.' } },
      ],
    },
    {
      pageId: 'tr-p03-listening',
      pageOrder: 3,
      pageLabel: '127',
      side: 'right',
      pageKind: 'exercise-page',
      blocks: [
        { blockId: 'tr-b11-yesang', kind: 'section-heading', payload: { title: '예상문제', level: 2 } },
        {
          blockId: 'tr-b12-listen',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: '[1~2] 다음을 듣고 알맞은 그래프를 고르십시오.',
            items: [
              {
                itemId: 'tr-l1',
                audioCue: { cueId: 'tr-c-l1', trackKey: 'track-18', transcriptFallback: '남자: 요리 동아리 회원이 해마다 늘고 있습니다.' },
                options: [memberChart('tr-l1-a', '①', [20, 35, 50]), memberChart('tr-l1-b', '②', [50, 35, 20]), memberChart('tr-l1-c', '③', [30, 30, 30]), memberChart('tr-l1-d', '④', [20, 45, 25])],
                correctOptionIds: ['tr-l1-a'],
              },
              {
                itemId: 'tr-l2',
                audioCue: { cueId: 'tr-c-l2', assetId: 'lab-audio-sample', transcriptFallback: '여자: 회원 수가 작년에 크게 늘었다가 올해는 줄었습니다.' },
                options: [memberChart('tr-l2-a', '①', [20, 35, 50]), memberChart('tr-l2-b', '②', [50, 35, 20]), memberChart('tr-l2-c', '③', [30, 30, 30]), memberChart('tr-l2-d', '④', [20, 45, 25])],
                correctOptionIds: ['tr-l2-d'],
              },
            ],
          },
        },
        {
          blockId: 'tr-b13-script',
          kind: 'dialogue',
          payload: {
            title: '듣기 대본',
            speakers: [
              { speakerId: 'tr-spk-m', name: '남자' },
              { speakerId: 'tr-spk-w', name: '여자' },
            ],
            lines: [
              { lineId: 'tr-l-d1', speakerId: 'tr-spk-m', text: '우리 요리 동아리 회원이 해마다 늘고 있네요.' },
              { lineId: 'tr-l-d2', speakerId: 'tr-spk-w', text: '네, 올해는 **처음보다 두 배가 넘었어요**.' },
            ],
          },
        },
      ],
    },
    {
      pageId: 'tr-p04-writing',
      pageOrder: 4,
      pageLabel: '128',
      side: 'left',
      pageKind: 'writing-page',
      blocks: [
        { blockId: 'tr-b14-label', kind: 'section-heading', payload: { title: '쓰기 53번 | 황금 레시피', subtitle: '그래프 설명하는 글 쓰기', level: 2 } },
        {
          blockId: 'tr-b15-rank',
          kind: 'cue-table',
          payload: {
            caption: 'Ranking 05',
            headers: ['순위', '표현', '예문'],
            rows: [
              { lineId: 'tr-l-rk1', cells: ['01', '-에 따르면', '조사에 따르면 회원이 늘었다.'] },
              { lineId: 'tr-l-rk2', cells: ['02', '-(으)로 나타났다', '50%로 나타났다.'] },
              { lineId: 'tr-l-rk3', cells: ['03', '-에 비해', '작년에 비해 두 배가 되었다.'] },
            ],
          },
        },
        {
          blockId: 'tr-b16-write',
          kind: 'exercise-write',
          exerciseVersion: 1,
          payload: {
            prompt: '[53] 위 그래프를 보고 요리 동아리 회원 수의 변화를 200~300자로 쓰십시오.',
            surface: 'notebook',
            items: [{ itemId: 'tr-w1', minChars: 200, maxChars: 300 }],
          },
        },
      ],
    },
    {
      pageId: 'tr-p05-mock-cover',
      pageOrder: 5,
      pageLabel: '',
      side: 'right',
      pageKind: 'exam-cover',
      blocks: [
        { blockId: 'tr-b17-mock', kind: 'section-heading', payload: { title: '실전모의고사', subtitle: 'TOPIK Ⅱ (3급) · 듣기, 쓰기, 읽기', level: 1 } },
      ],
    },
    {
      pageId: 'tr-p06-mock',
      pageOrder: 6,
      pageLabel: '140',
      side: 'left',
      pageKind: 'exam-page',
      blocks: [
        { blockId: 'tr-b18-pill', kind: 'section-heading', payload: { badge: '3급 실전모의고사', title: 'TOPIK Ⅱ 듣기 (1번 ~ 2번)', level: 3 } },
        {
          blockId: 'tr-b19-mockq',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: '[1~2] 다음을 듣고 가장 알맞은 그림을 고르십시오.',
            items: [
              {
                itemId: 'tr-m1',
                audioCue: { cueId: 'tr-c-m1', trackKey: 'track-01', transcriptFallback: '여자: 이 운동화 좀 신어 봐도 돼요?' },
                options: [
                  { optionId: 'tr-m1-a', label: '①', assetId: 'tr-mock-shoe-1' },
                  { optionId: 'tr-m1-b', label: '②', assetId: 'tr-mock-shoe-2' },
                  { optionId: 'tr-m1-c', label: '③', assetId: 'tr-mock-shoe-3' },
                  { optionId: 'tr-m1-d', label: '④', assetId: 'tr-mock-shoe-4' },
                ],
                correctOptionIds: ['tr-m1-a'],
              },
            ],
          },
        },
      ],
    },
  ],
}

export const TOPIK_RECIPE_SAMPLE_TRANSLATIONS_VI: Readonly<Record<string, string>> = {}
