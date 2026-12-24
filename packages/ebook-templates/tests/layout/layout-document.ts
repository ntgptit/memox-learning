import type { EbookBlock, EbookChapterDocument } from '../../src/core/schema/index.ts'

export const LAYOUT_ASSETS: Readonly<Record<string, readonly [number, number]>> = {
  thumb: [64, 64],
  wide: [600, 300],
  tall: [400, 500],
}

const yesNo = (itemId: string) => [
  { optionId: `${itemId}-o`, label: 'O' },
  { optionId: `${itemId}-x`, label: 'X' },
]

const blocks: EbookBlock[] = [
  {
    blockId: 'lay-choice',
    kind: 'exercise-choice',
    exerciseVersion: 1,
    payload: {
      prompt: '맞으면 O, 틀리면 X 하세요.',
      items: [
        { itemId: 'lc-1', prompt: '민수 씨는 아침마다 공원에서 운동을 하고 회사에 갑니다.', options: yesNo('lc-1'), correctOptionIds: ['lc-1-o'] },
        { itemId: 'lc-2', prompt: '짧은 문장입니다.', hint: '힌트', options: yesNo('lc-2'), correctOptionIds: ['lc-2-x'] },
        { itemId: 'lc-3', prompt: '그림이 있는 문장입니다.', assetId: 'thumb', options: yesNo('lc-3'), correctOptionIds: ['lc-3-x'] },
        {
          itemId: 'lc-4',
          prompt: '그림을 보고 고르세요.',
          assetId: 'thumb',
          options: [
            { optionId: 'lc-4-a', label: '도서관에 갑니다' },
            { optionId: 'lc-4-b', label: '공원에 갑니다' },
          ],
          correctOptionIds: ['lc-4-a'],
        },
      ],
    },
  },
  {
    blockId: 'lay-groups',
    kind: 'exercise-choice',
    exerciseVersion: 1,
    payload: {
      groups: [
        {
          groupId: 'lg-a',
          prompt: '가: 어디에 가요?\n나: 친구를 만나러 가요.',
          items: [{ itemId: 'lg-1', prompt: '두 사람은 친구입니다.', options: yesNo('lg-1'), correctOptionIds: ['lg-1-o'] }],
        },
        {
          groupId: 'lg-b',
          prompt: '오늘 날씨에 대한 글입니다.',
          items: [{ itemId: 'lg-2', prompt: '오늘은 비가 옵니다.', options: yesNo('lg-2'), correctOptionIds: ['lg-2-o'] }],
        },
      ],
    },
  },
  {
    blockId: 'lay-fill',
    kind: 'exercise-fill',
    exerciseVersion: 1,
    payload: {
      items: [
        { itemId: 'lf-1', assetId: 'thumb', promptBefore: '저는', promptAfter: '에 가요.', acceptedAnswers: ['학교'] },
        { itemId: 'lf-2', assetId: 'thumb', acceptedAnswers: ['학교'] },
        { itemId: 'lf-3', assetId: 'thumb', promptBefore: '이것은 무엇입니까?', acceptedAnswers: ['책'] },
      ],
    },
  },
  {
    blockId: 'lay-match',
    kind: 'exercise-match',
    exerciseVersion: 1,
    payload: {
      leftItems: [
        { itemId: 'lm-1', label: '우산', assetId: 'thumb' },
        { itemId: 'lm-2', label: '모자', assetId: 'thumb' },
      ],
      rightOptions: [
        { optionId: 'lm-a', label: '비가 와요' },
        { optionId: 'lm-b', label: '햇빛이 강해요' },
      ],
      pairs: [
        { itemId: 'lm-1', optionId: 'lm-a' },
        { itemId: 'lm-2', optionId: 'lm-b' },
      ],
    },
  },
  {
    blockId: 'lay-calendar',
    kind: 'cue-table',
    payload: {
      headers: ['일', '월', '화', '수', '목', '금', '토'],
      rows: [
        { lineId: 'cal-1', cells: ['', '', '', '', '1', '2', '3'] },
        { lineId: 'cal-2', cells: ['4', '5', '6', '7', '8', '9', '10'] },
      ],
    },
  },
  {
    blockId: 'lay-calendar-events',
    kind: 'cue-table',
    payload: {
      headers: ['일', '월', '화', '수', '목', '금', '토'],
      rows: [
        { lineId: 'cev-1', cells: ['11', '12', '13 (한국어 시험)', '14', '15', '16 (민준 생일)', '17 (동아리 모임)'] },
        { lineId: 'cev-2', cells: ['18', '19', '20', '21', '22', '23 (한글날)', '24'] },
      ],
    },
  },
  {
    blockId: 'lay-column-groups',
    kind: 'cue-table',
    payload: {
      caption: '지역별 방문객',
      columnGroups: [{ label: '', span: 1 }, { label: '작년', span: 2 }, { label: '올해', span: 2 }],
      headers: ['지역', '방문객', '숙박 여행', '방문객', '숙박 여행'],
      rows: [
        { lineId: 'cgr-1', cells: ['제주도', '1,240,000명', '860,000명', '1,310,000명', '905,000명'] },
        { lineId: 'cgr-2', cells: ['강원도', '980,000명', '410,000명', '1,020,000명', '455,000명'] },
      ],
    },
  },
  {
    blockId: 'lay-grouped',
    kind: 'cue-table',
    payload: {
      headers: ['구분', '항목', '비율'],
      rows: [
        { lineId: 'grp-1', group: 'spend', cells: ['지출', '식비', '40.8'] },
        { lineId: 'grp-2', group: 'spend', cells: ['지출', '교통비', '22.6'] },
        { lineId: 'grp-3', cells: ['합계', '전체', '100.0'] },
      ],
    },
  },
  {
    blockId: 'lay-long-cells',
    kind: 'cue-table',
    payload: {
      headers: ['단위', '종류', '예', '상황', '하면 안 되는 일'],
      rows: [
        { lineId: 'lng-1', cells: ['여러 대', '자동차', '한 대, 두 대, 세 대, 네 대, 다섯 대', '회사', '근무 중에 개인적인 일을 하면 안 돼요. 회사의 비밀을 외부에 알리면 안 돼요.'] },
        { lineId: 'lng-2', cells: ['여러 병', '물', '한 병, 두 병, 세 병, 네 병, 다섯 병', '학교', '수업 시간에 전화를 받으면 안 돼요.'] },
      ],
    },
  },
  {
    blockId: 'lay-narrow-table',
    kind: 'cue-table',
    payload: {
      caption: '우리 반 친구들이 좋아하는 음식과 자주 하는 운동을 조사한 결과',
      headers: ['이름', '좋아하는 음식', '자주 하는 운동', '도시'],
      rows: [
        { lineId: 'near-1', cells: ['민수', '비빔밥', '수영', '서울'] },
        { lineId: 'near-2', cells: ['수빈', '불고기', '등산', '부산'] },
      ],
    },
  },
  {
    blockId: 'lay-endings',
    kind: 'cue-table',
    payload: {
      headers: ['구분', '현재', '과거', '미래'],
      rows: [
        { lineId: 'end-1', cells: ['동사', '-나 보다', '-았/었나 보다', '-(으)ㄹ 건가 보다'] },
        { lineId: 'end-2', cells: ['형용사', '-ㄴ가 보다 / -은가 보다', '-았/었나 보다 / -았/었던가 보다', '-(으)ㄹ 건가 보다'] },
      ],
    },
  },
  {
    blockId: 'lay-chart',
    kind: 'chart',
    fallbackText: '만족도',
    payload: {
      chartType: 'bar',
      showValues: true,
      title: '만족도',
      unit: '점수',
      categories: [
        { categoryId: 'health', label: '건강 상태' },
        { categoryId: 'money', label: '재정 상태' },
        { categoryId: 'friends', label: '친구 관계' },
        { categoryId: 'home', label: '가정생활' },
        { categoryId: 'social', label: '사회생활' },
      ],
      series: [6.29, 6.56, 6.61, 6.61, 6.73, 6.93, 6.96].map((value, idx) => ({ seriesId: `y${String(idx)}`, label: `'0${String(idx + 3)}`, values: [value, value, value, value, value] })),
    },
  },
  {
    blockId: 'lay-exercise-table-groups',
    kind: 'exercise-table',
    exerciseVersion: 1,
    payload: {
      headers: ['구분', '흐엉', '민수', '수빈'],
      rows: [
        { rowId: 'eg-1', group: 'met', cells: [{ kind: 'static', text: '만난 사람' }, { kind: 'input', itemId: 'eg-1-a' }, { kind: 'input', itemId: 'eg-1-b' }, { kind: 'input', itemId: 'eg-1-c' }] },
        { rowId: 'eg-2', group: 'met', cells: [{ kind: 'static', text: '만난 사람' }, { kind: 'input', itemId: 'eg-2-a' }, { kind: 'input', itemId: 'eg-2-b' }, { kind: 'input', itemId: 'eg-2-c' }] },
      ],
    },
  },
  {
    blockId: 'lay-exercise-table',
    kind: 'exercise-table',
    exerciseVersion: 1,
    payload: {
      headers: ['사람', '하면 안 되는 일', '상황', '찬성', '반대'],
      rows: [
        {
          rowId: 'et-1',
          cells: [
            { kind: 'static', text: '민재' },
            { kind: 'static', text: '근무 중에 개인적인 일을 하면 안 되고 회사의 비밀을 외부에 알리면 안 돼요.' },
            { kind: 'static', text: '회사에서 일을 할 때 지켜야 하는 규칙이에요.' },
            { kind: 'check', itemId: 'et-1-y', exclusiveGroup: 'side' },
            { kind: 'check', itemId: 'et-1-n', exclusiveGroup: 'side' },
          ],
        },
      ],
    },
  },
  {
    blockId: 'lay-tip-short',
    kind: 'page-note',
    payload: { tone: 'tip', title: 'TIPS', body: '듣기 전에 질문을 먼저 읽으세요.' },
  },
  {
    blockId: 'lay-tip-long',
    kind: 'page-note',
    payload: { tone: 'tip', title: '-(으)ㄹ 것 같다 · -(으)ㄹ 모양이다 · -(으)ㄹ 텐데', body: '세 문형은 모두 짐작을 나타내지만 -은가 하는 의문과는 다릅니다.' },
  },
  {
    blockId: 'lay-note-long',
    kind: 'page-note',
    payload: { tone: 'info', title: '글의 순서를 찾을 때 먼저 확인해야 하는 표현과 그 표현의 쓰임', body: '이어 주는 말을 먼저 찾으세요.' },
  },
  {
    blockId: 'lay-gallery',
    kind: 'illustration-gallery',
    payload: {
      columns: 2,
      items: [
        { itemId: 'gal-a', assetId: 'wide', alt: '떡', caption: 'ⓐ' },
        { itemId: 'gal-b', assetId: 'wide', alt: '한과', caption: 'ⓑ' },
        { itemId: 'gal-c', assetId: 'wide', alt: '차', caption: 'ⓒ' },
        { itemId: 'gal-d', assetId: 'tall', alt: '술', caption: 'ⓓ' },
      ],
    },
  },
]

export const LAYOUT_PAGE: EbookChapterDocument['pages'][number] = {
  pageId: 'layout-guard',
  pageOrder: 900,
  pageLabel: '900',
  pageKind: 'exercise-page',
  blocks,
}

export const LAYOUT_TRANSLATIONS_VI: Readonly<Record<string, string>> = {
  'line:cal-1': 'Tuần 1: thứ năm ngày 1 – thứ bảy ngày 3',
  'line:cal-2': 'Tuần 2: chủ nhật ngày 4 – thứ bảy ngày 10',
  'line:cev-1': 'Tuần 3: thứ ba ngày 13 là ngày thi tiếng Hàn',
  'line:grp-1': 'Chi tiêu: tiền ăn chiếm 40.8 phần trăm tổng số tiền đã tiêu trong tháng',
  'line:grp-2': 'Chi tiêu: tiền đi lại chiếm 22.6 phần trăm tổng số tiền đã tiêu trong tháng',
  'chartCategory:lay-chart:health': 'Tình trạng sức khỏe',
  'chartCategory:lay-chart:money': 'Tình trạng tài chính',
  'chartCategory:lay-chart:friends': 'Quan hệ bạn bè',
  'chartCategory:lay-chart:home': 'Đời sống gia đình',
  'chartCategory:lay-chart:social': 'Đời sống xã hội',
  'rowGroup:lay-exercise-table-groups:met': 'Người tôi đã gặp và ảnh hưởng đến tôi',
  'item:gal-a': 'ⓐ Bánh tteok',
  'item:gal-b': 'ⓑ Bánh kẹo truyền thống làm từ bột, mật ong và các loại hạt, thường dùng trong ngày lễ',
  'item:gal-c': 'ⓒ Trà',
  'item:gal-d': 'ⓓ Rượu',
}
