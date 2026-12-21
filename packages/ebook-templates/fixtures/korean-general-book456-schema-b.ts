import type { EbookChapterDocument } from '../src/core/schema/index.ts'

type EbookPage = EbookChapterDocument['pages'][number]

const COUNTRIES = ['가나', '나라', '다온', '라엘', '마루', '바다', '사랑', '아라', '자람', '차오', '카이', '타라', '파란', '하늘', '한빛']

export const BOOK456_SCHEMA_B_PAGE: EbookPage = {
  pageId: 'b456-p91-schema-b',
  pageOrder: 91,
  pageLabel: '91',
  side: 'left',
  pageKind: 'reading-page',
  blocks: [
    {
      blockId: 'b456-h1',
      kind: 'section-heading',
      payload: { title: '읽어 봅시다', subtitle: '그래프, 문단 표시, 활용 표현, 다시 듣기', level: 2 },
    },
    {
      blockId: 'b456-rp1',
      kind: 'reading-passage',
      payload: {
        title: '동네 시장 이야기',
        paragraphs: [
          { lineId: 'b456-rp1-l1', marker: '1', text: '우리 동네 시장은 아침 일찍 문을 연다. 상인들은 해가 뜨기 전부터 물건을 정리한다.' },
          { lineId: 'b456-rp1-l2', marker: '2', text: '시장은 오십 년 전에 작은 골목에서 시작되었다. 지금은 가게가 백 곳이 넘는다.' },
          { lineId: 'b456-rp1-l3', marker: '3', text: '요즘에는 젊은 사람들도 시장을 자주 찾는다. 사진을 찍기 좋은 장소가 많기 때문이다.' },
          { lineId: 'b456-rp1-l4', marker: '4', text: '시장 사람들은 앞으로도 이웃과 함께하는 시장을 만들고 싶어 한다.' },
        ],
      },
    },
    {
      blockId: 'b456-q1',
      kind: 'exercise-choice',
      exerciseVersion: 1,
      payload: {
        prompt: '글을 읽고 알맞은 문단을 고르십시오.',
        items: [
          {
            itemId: 'b456-q1-1',
            prompt: '시장의 역사를 소개하는 문단은 무엇입니까?',
            options: [
              { optionId: 'b456-q1-1-a', label: 'ⓐ 1' },
              { optionId: 'b456-q1-1-b', label: 'ⓑ 2' },
              { optionId: 'b456-q1-1-c', label: 'ⓒ 3' },
            ],
            correctOptionIds: ['b456-q1-1-b'],
          },
        ],
      },
    },
    {
      blockId: 'b456-c1',
      kind: 'chart',
      fallbackText: '하루 독서 시간: 월 30분, 화 45분, 수 20분, 목 35분, 금 50분',
      payload: {
        chartType: 'bar',
        title: '하루 독서 시간',
        unit: '분',
        showValues: true,
        categories: [
          { categoryId: 'mon', label: '월' },
          { categoryId: 'tue', label: '화' },
          { categoryId: 'wed', label: '수' },
          { categoryId: 'thu', label: '목' },
          { categoryId: 'fri', label: '금' },
        ],
        series: [{ seriesId: 'minutes', label: '독서 시간', values: [30, 45, 20, 35, 50] }],
        sourceNote: '자료: 우리 반 설문',
      },
    },
    {
      blockId: 'b456-c2',
      kind: 'chart',
      fallbackText: '나라별 찬성 비율(매우 찬성, 다소 찬성) 표',
      payload: {
        chartType: 'bar-horizontal',
        title: '“함께 사는 것이 좋다”에 대한 찬성 비율',
        unit: '%',
        stacked: true,
        categories: COUNTRIES.map((label, idx) => ({ categoryId: `n${String(idx + 1)}`, label })),
        series: [
          { seriesId: 'strong', label: '매우 찬성', values: COUNTRIES.map((_, idx) => 4 + ((idx * 7) % 20)) },
          { seriesId: 'some', label: '다소 찬성', values: COUNTRIES.map((_, idx) => 10 + ((idx * 11) % 30)) },
        ],
        sourceNote: '자료: 가상 조사(연습용)',
      },
    },
    {
      blockId: 'b456-c3',
      kind: 'chart',
      fallbackText: '도서관 이용자 수와 어린이 비율, 2016~2025',
      payload: {
        chartType: 'bar-line',
        title: '최근 10년 도서관 이용 추세',
        showValues: true,
        categories: Array.from({ length: 10 }, (_, idx) => ({ categoryId: `y${String(2016 + idx)}`, label: String(2016 + idx) })),
        series: [
          { seriesId: 'all', label: '전체 이용자', render: 'bar', values: [375616, 362673, 334030, 320063, 306573, 304932, 310944, 316375, 332752, 345592] },
          { seriesId: 'kids', label: '어린이 이용자', render: 'bar', values: [12188, 10570, 12319, 15234, 15913, 25658, 35447, 43121, 39690, 38491] },
          { seriesId: 'rate', label: '어린이 비율(%)', render: 'line', axis: 'secondary', values: [3.2, 2.9, 3.7, 4.8, 5.2, 8.4, 11.4, 13.6, 11.9, 11.1] },
        ],
        sourceNote: '자료: 가상 통계(연습용)',
      },
    },
    {
      blockId: 'b456-c4',
      kind: 'chart',
      fallbackText: '이사하는 이유: 직장 35%, 학교 31%, 집값 20%, 이웃 10%, 기타 4%',
      payload: {
        chartType: 'pie',
        title: '이사하는 이유',
        unit: '%',
        categories: [
          { categoryId: 'work', label: '직장 때문에' },
          { categoryId: 'school', label: '학교 때문에' },
          { categoryId: 'price', label: '집값 때문에' },
          { categoryId: 'neighbor', label: '이웃 때문에' },
          { categoryId: 'other', label: '기타' },
        ],
        series: [{ seriesId: 'share', label: '비율', values: [35, 31, 20, 10, 4] }],
      },
    },
    {
      blockId: 'b456-c5',
      kind: 'chart',
      fallbackText: '월별 기온: 서울과 부산',
      payload: {
        chartType: 'line',
        title: '월별 평균 기온',
        unit: '°C',
        categories: ['1월', '3월', '5월', '7월', '9월', '11월'].map((label, idx) => ({ categoryId: `m${String(idx * 2 + 1)}`, label })),
        series: [
          { seriesId: 'seoul', label: '서울', values: [-2.4, 5.7, 17.8, 25.7, 21.2, 7.6] },
          { seriesId: 'busan', label: '부산', values: [3.2, 8.7, 17.3, 24.5, 22.1, 11.5] },
        ],
      },
    },
    {
      blockId: 'b456-l1',
      kind: 'exercise-choice',
      exerciseVersion: 1,
      payload: {
        prompt: '대화를 잘 듣고 알맞은 것을 고르십시오.',
        audioCue: { cueId: 'b456-l1-cue', trackKey: 'lab-track-01', label: 'TRACK 01', transcriptFallback: '남자: 내일 시장에 같이 갈래요? 여자: 좋아요.' },
        items: [
          {
            itemId: 'b456-l1-1',
            prompt: '두 사람은 내일 어디에 갑니까?',
            options: [
              { optionId: 'b456-l1-1-a', label: 'ⓐ 시장' },
              { optionId: 'b456-l1-1-b', label: 'ⓑ 학교' },
            ],
            correctOptionIds: ['b456-l1-1-a'],
          },
        ],
      },
    },
    {
      blockId: 'b456-w1',
      kind: 'exercise-write',
      exerciseVersion: 1,
      payload: {
        prompt: '다시 한 번 듣고 들은 내용을 베트남어로 통역해 보십시오.',
        replayOf: { blockId: 'b456-l1' },
        responseLanguage: 'vi',
        items: [{ itemId: 'b456-w1-1', sampleAnswer: 'Người nam rủ người nữ ngày mai cùng đi chợ.' }],
      },
    },
    {
      blockId: 'b456-w2',
      kind: 'exercise-write',
      exerciseVersion: 1,
      payload: {
        prompt: '글을 읽고 메모한 후 한 편의 글을 완성해 보십시오.',
        surface: 'notebook',
        items: [
          { itemId: 'b456-w2-1', prompt: '내가 좋아하는 동네 장소', cueChips: ['-는 데다가', '-(으)ㄹ 뿐만 아니라'] },
          { itemId: 'b456-w2-2', prompt: '그 장소를 좋아하게 된 계기', cueChips: ['-다가', '-게 되다', '-더라고요'] },
          { itemId: 'b456-w2-3', prompt: '앞으로 바라는 점' },
        ],
      },
    },
    {
      blockId: 'b456-w3',
      kind: 'exercise-write',
      exerciseVersion: 1,
      payload: {
        prompt: '우리 동네를 소개하는 글을 써 보십시오.',
        items: [
          { itemId: 'b456-w3-1', prompt: '동네 이름과 위치', hint: '우리 동네는 … 에 있습니다. __가까운 곳__에 … 이/가 있습니다.' },
          { itemId: 'b456-w3-2', prompt: '동네에서 자주 가는 곳', minChars: 30 },
          { itemId: 'b456-w3-3', prompt: '동네를 한 문장으로 소개하기', maxChars: 40 },
        ],
      },
    },
    {
      blockId: 'b456-hf1',
      kind: 'exercise-fill',
      exerciseVersion: 1,
      payload: {
        prompt: '그림을 보고 알맞게 쓰십시오.',
        items: [
          {
            itemId: 'b456-hf1-1',
            assetId: 'b1-fam-father',
            hint: '50살 / 5월 7일',
            ignorePunctuation: true,
            segments: [
              { kind: 'text', text: '우리 아버지의 ' },
              { kind: 'blank', blankId: 'b456-hf1-1-b1', acceptedAnswers: ['연세'] },
              { kind: 'text', text: '는 쉰이십니다. 아버지의 ' },
              { kind: 'blank', blankId: 'b456-hf1-1-b2', acceptedAnswers: ['생신'] },
              { kind: 'text', text: '은 5월입니다.' },
            ],
          },
          {
            itemId: 'b456-hf1-2',
            hint: '__크다__',
            ignorePunctuation: true,
            promptBefore: '이 치마는 작아요. ↔',
            acceptedAnswers: ['이 치마는 커요', '치마가 커요'],
          },
        ],
      },
    },
    {
      blockId: 'b456-hc1',
      kind: 'exercise-choice',
      exerciseVersion: 1,
      payload: {
        prompt: '알맞은 것을 고르십시오.',
        items: [
          {
            itemId: 'b456-hc1-1',
            prompt: '주말에 어디에 갔어요?',
            hint: '책을 **빌리러** 갔습니다.',
            options: [
              { optionId: 'b456-hc1-1-a', label: '도서관' },
              { optionId: 'b456-hc1-1-b', label: '병원' },
              { optionId: 'b456-hc1-1-c', label: '시장' },
            ],
            correctOptionIds: ['b456-hc1-1-a'],
          },
        ],
      },
    },
    {
      blockId: 'b456-ho1',
      kind: 'exercise-order',
      exerciseVersion: 1,
      payload: {
        prompt: '순서대로 배열하여 문장을 만드십시오.',
        items: [
          {
            itemId: 'b456-ho1-1',
            hint: '누가 → 무엇을 → 어떻게',
            tokens: [
              { optionId: 'b456-ho1-1-a', text: '저는' },
              { optionId: 'b456-ho1-1-b', text: '아침을' },
              { optionId: 'b456-ho1-1-c', text: '먹었어요' },
            ],
            correctOrders: [['b456-ho1-1-a', 'b456-ho1-1-b', 'b456-ho1-1-c']],
          },
        ],
      },
    },
  ],
}

export const BOOK456_SCHEMA_B_TRANSLATIONS_VI: Readonly<Record<string, string>> = {
  'line:b456-rp1-l1': 'Chợ khu phố chúng tôi mở cửa từ sáng sớm. Các tiểu thương sắp xếp hàng từ trước khi mặt trời mọc.',
  'line:b456-rp1-l2': 'Chợ bắt đầu từ một con hẻm nhỏ năm mươi năm trước. Giờ đây có hơn một trăm cửa hàng.',
  'line:b456-rp1-l3': 'Dạo này người trẻ cũng hay đến chợ, vì có nhiều chỗ đẹp để chụp ảnh.',
  'line:b456-rp1-l4': 'Người ở chợ muốn tiếp tục xây dựng một khu chợ gắn bó với hàng xóm.',
  'block:b456-c1': 'Thời gian đọc sách mỗi ngày',
  'caption:b456-c1': 'Nguồn: khảo sát lớp',
  'chartSeries:b456-c1:minutes': 'Thời gian đọc',
  'chartCategory:b456-c1:mon': 'Thứ hai',
  'chartCategory:b456-c1:tue': 'Thứ ba',
  'chartCategory:b456-c1:wed': 'Thứ tư',
  'chartCategory:b456-c1:thu': 'Thứ năm',
  'chartCategory:b456-c1:fri': 'Thứ sáu',
  'block:b456-c2': 'Tỉ lệ đồng ý với “sống cùng nhau thì tốt hơn”',
  'chartSeries:b456-c2:strong': 'Rất đồng ý',
  'chartSeries:b456-c2:some': 'Khá đồng ý',
  'block:b456-c3': 'Xu hướng sử dụng thư viện 10 năm gần đây',
  'chartSeries:b456-c3:all': 'Tổng số người dùng',
  'chartSeries:b456-c3:kids': 'Người dùng là trẻ em',
  'chartSeries:b456-c3:rate': 'Tỉ lệ trẻ em (%)',
  'block:b456-c4': 'Lý do chuyển nhà',
  'chartCategory:b456-c4:work': 'Vì công việc',
  'chartCategory:b456-c4:school': 'Vì trường học',
  'chartCategory:b456-c4:price': 'Vì giá nhà',
  'chartCategory:b456-c4:neighbor': 'Vì hàng xóm',
  'chartCategory:b456-c4:other': 'Khác',
  'block:b456-c5': 'Nhiệt độ trung bình theo tháng',
  'chartSeries:b456-c5:seoul': 'Seoul',
  'chartSeries:b456-c5:busan': 'Busan',
}
