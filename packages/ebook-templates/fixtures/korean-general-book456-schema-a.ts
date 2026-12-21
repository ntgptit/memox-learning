import type { EbookChapterDocument } from '../src/core/schema/index.ts'

type EbookPage = EbookChapterDocument['pages'][number]

export const BOOK456_SCHEMA_A_PAGE: EbookPage = {
  pageId: 'b456-pa-schema',
  pageOrder: 91,
  pageLabel: 'Schema 4-6 A',
  side: 'left',
  pageKind: 'exercise-page',
  blocks: [
    {
      blockId: 'b456a-head',
      kind: 'section-heading',
      payload: { title: '듣기', subtitle: '새 형식 연습', level: 2 },
    },
    {
      blockId: 'b456a-set',
      kind: 'exercise-set',
      exerciseVersion: 1,
      payload: {
        prompt: '대화를 듣고 물음에 답하십시오.',
        audioCue: { cueId: 'b456a-set-cue', trackKey: 'cd1-track-35', assetId: null, label: 'TRACK 35' },
        parts: [
          {
            partId: 'b456a-set-p1',
            kind: 'exercise-choice',
            prompt: '두 사람은 어디에서 만납니까?',
            payload: {
              items: [
                {
                  itemId: 'b456a-set-c1',
                  options: [
                    { optionId: 'b456a-set-c1-a', label: 'ⓐ 도서관' },
                    { optionId: 'b456a-set-c1-b', label: 'ⓑ 공원 입구' },
                    { optionId: 'b456a-set-c1-c', label: 'ⓒ 학교 식당' },
                  ],
                  correctOptionIds: ['b456a-set-c1-b'],
                },
              ],
            },
          },
          {
            partId: 'b456a-set-p2',
            kind: 'exercise-table',
            prompt: '들은 내용을 표에 정리하십시오.',
            payload: {
              columnGroups: [
                { label: '', span: 2 },
                { label: '의견', span: 2 },
                { label: '', span: 1 },
              ],
              headers: ['사람', '항목', '찬성', '반대', '메모'],
              rows: [
                {
                  rowId: 'b456a-set-r1',
                  group: 'minjae',
                  cells: [
                    { kind: 'static', text: '민재' },
                    { kind: 'static', text: '운동 시간' },
                    { kind: 'check', itemId: 'b456a-set-r1-yes', exclusiveGroup: 'side' },
                    { kind: 'check', itemId: 'b456a-set-r1-no', exclusiveGroup: 'side' },
                    { kind: 'input', itemId: 'b456a-set-r1-memo', acceptedAnswers: ['아침'] },
                  ],
                },
                {
                  rowId: 'b456a-set-r2',
                  group: 'minjae',
                  cells: [
                    { kind: 'static', text: '민재' },
                    { kind: 'static', text: '장소' },
                    { kind: 'check', itemId: 'b456a-set-r2-yes', exclusiveGroup: 'side' },
                    { kind: 'check', itemId: 'b456a-set-r2-no', exclusiveGroup: 'side' },
                    { kind: 'input', itemId: 'b456a-set-r2-memo' },
                  ],
                },
                {
                  rowId: 'b456a-set-r3',
                  cells: [
                    { kind: 'static', text: '수빈' },
                    { kind: 'static', text: '운동 시간' },
                    { kind: 'check', itemId: 'b456a-set-r3-yes', exclusiveGroup: 'side' },
                    { kind: 'check', itemId: 'b456a-set-r3-no', exclusiveGroup: 'side' },
                    { kind: 'input', itemId: 'b456a-set-r3-memo', acceptedAnswers: ['저녁'] },
                  ],
                },
              ],
            },
          },
        ],
      },
    },
    {
      blockId: 'b456a-survey',
      kind: 'exercise-choice',
      exerciseVersion: 1,
      payload: {
        prompt: '여러분의 생활을 생각해 보고 고르십시오.',
        items: [
          {
            itemId: 'b456a-survey-1',
            prompt: '하루에 30분 이상 걷습니까?',
            ungraded: true,
            options: [
              { optionId: 'b456a-survey-1-y', label: '네' },
              { optionId: 'b456a-survey-1-n', label: '아니요' },
            ],
          },
          {
            itemId: 'b456a-survey-2',
            prompt: '관심 있는 운동을 모두 고르십시오.',
            ungraded: true,
            multiple: true,
            options: [
              { optionId: 'b456a-survey-2-a', label: '수영' },
              { optionId: 'b456a-survey-2-b', label: '등산' },
              { optionId: 'b456a-survey-2-c', label: '요가' },
              { optionId: 'b456a-survey-2-d', label: '기타' },
            ],
          },
        ],
      },
    },
    {
      blockId: 'b456a-open',
      kind: 'exercise-fill',
      exerciseVersion: 1,
      payload: {
        prompt: '빈칸에 알맞은 내용을 써서 글을 완성하십시오.',
        items: [
          {
            itemId: 'b456a-open-1',
            segments: [
              { kind: 'text', text: '건강을 지키려면 ' },
              { kind: 'blank', blankId: 'b456a-open-1-b', open: true, sampleAnswer: '규칙적으로 운동하고 충분히 자야 합니다' },
              { kind: 'text', text: '.' },
            ],
          },
          {
            itemId: 'b456a-open-2',
            segments: [
              { kind: 'text', text: '저는 아침마다 공원' },
              { kind: 'blank', blankId: 'b456a-open-2-b', acceptedAnswers: ['에서'] },
              { kind: 'text', text: ' 산책합니다.' },
            ],
          },
        ],
      },
    },
    {
      blockId: 'b456a-cue',
      kind: 'cue-table',
      payload: {
        caption: '주말 계획',
        columnGroups: [
          { label: '', span: 2 },
          { label: '토요일', span: 1 },
          { label: '일요일', span: 1 },
        ],
        headers: ['지역', '도시', '오전', '오후'],
        rows: [
          { lineId: 'b456a-cue-r1', group: 'south', cells: ['남쪽', '부산', '바다 구경', '시장 구경'] },
          { lineId: 'b456a-cue-r2', group: 'south', cells: ['남쪽', '제주', '등산', '박물관'] },
          { lineId: 'b456a-cue-r3', cells: ['북쪽', '서울', '궁 산책', '공연 관람'] },
        ],
      },
    },
    {
      blockId: 'b456a-write',
      kind: 'exercise-write',
      exerciseVersion: 1,
      payload: {
        prompt: '글을 읽고 단락별로 정리하십시오.',
        surface: 'notebook',
        items: [
          {
            itemId: 'b456a-write-1',
            prompt: '①단락의 중심 내용은 무엇입니까?',
            sampleAnswer: '규칙적인 운동이 건강에 도움이 된다는 내용입니다.',
          },
          { itemId: 'b456a-write-2', prompt: '다음 표현을 사용해서 쓰십시오.\n-기 위해서 · -는 것이 좋다 · -아/어야 하다' },
        ],
      },
    },
  ],
}

export const BOOK456_SCHEMA_A_TRANSLATIONS_VI: Readonly<Record<string, string>> = {
  'prompt:b456a-set': 'Nghe hội thoại và trả lời câu hỏi.',
  'partPrompt:b456a-set:b456a-set-p1': 'Hai người gặp nhau ở đâu?',
  'partPrompt:b456a-set:b456a-set-p2': 'Ghi nội dung đã nghe vào bảng.',
  'rowGroup:b456a-set:minjae': 'Min-jae',
  'prompt:b456a-survey': 'Hãy nghĩ về sinh hoạt của bạn và chọn.',
  'prompt:b456a-open': 'Viết nội dung phù hợp vào chỗ trống để hoàn thành đoạn văn.',
  'caption:b456a-cue': 'Kế hoạch cuối tuần',
  'rowGroup:b456a-cue:south': 'Miền Nam',
  'prompt:b456a-write': 'Đọc bài và tóm tắt theo từng đoạn.',
  'itemPrompt:b456a-write:b456a-write-2': 'Hãy viết có dùng các mẫu sau.\n-기 위해서 · -는 것이 좋다 · -아/어야 하다',
}
