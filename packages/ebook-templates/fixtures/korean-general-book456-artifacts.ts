import type { EbookChapterDocument } from '../src/core/schema/index.ts'

type EbookPage = EbookChapterDocument['pages'][number]

export const BOOK456_ARTIFACT_PAGE: EbookPage = {
  pageId: 'b456-p90-artifacts',
  pageOrder: 91,
  pageLabel: 'Tư liệu Tập 4–6',
  side: 'left',
  pageKind: 'reading-page',
  blocks: [
    {
      blockId: 'b456-a00-head',
      kind: 'section-heading',
      payload: { title: '읽기', subtitle: 'Tư liệu thực tế Tập 4–6 (bản mẫu tự biên soạn)', level: 2 },
    },
    {
      blockId: 'b456-a01-news',
      kind: 'artifact-card',
      payload: {
        variant: 'news-article',
        title: '동네 도서관, 밤 10시까지 문 연다\n퇴근 후 이용하는 주민 늘어',
        avatarAssetId: 'b456-a01-photo',
        fields: [
          { fieldId: 'b456-a01-f1', label: '신문', value: '마을신문' },
          { fieldId: 'b456-a01-f2', label: '날짜', value: '2026.05.12' },
        ],
        lines: [
          { lineId: 'b456-a01-l1', text: '다음 달부터 동네 도서관이 평일 밤 10시까지 문을 연다. 저녁에만 시간을 낼 수 있는 직장인을 위한 결정이다.' },
          { lineId: 'b456-a01-l2', text: '도서관 측은 이용자가 많으면 주말 운영 시간도 늘릴 계획이라고 밝혔다.' },
        ],
      },
    },
    {
      blockId: 'b456-a02-news-plain',
      kind: 'artifact-card',
      payload: {
        variant: 'news-article',
        lines: [
          { lineId: 'b456-a02-l1', text: '올해 봄 축제에는 지난해보다 두 배 많은 사람이 찾아왔다. 축제 준비 위원회는 자원봉사자 덕분이라고 말했다.' },
        ],
        fields: [{ fieldId: 'b456-a02-f1', label: '출처', value: '2026.04.30 지역방송국인터넷뉴스편집부특별취재팀' }],
      },
    },
    {
      blockId: 'b456-a03-clip',
      kind: 'artifact-card',
      payload: {
        variant: 'headline-clipping',
        title: '청년 창업 지원금 두 배로\n“아이디어만 있으면 도전”',
        lines: [
          { lineId: 'b456-a03-l1', text: '신청자 작년보다 30% 증가' },
          { lineId: 'b456-a03-l2', text: '심사 기간도 한 달로 줄어' },
        ],
      },
    },
    {
      blockId: 'b456-a04-clip-short',
      kind: 'artifact-card',
      payload: { variant: 'headline-clipping', title: '고래싸움에새우등터진다는말이딱맞는상황' },
    },
    {
      blockId: 'b456-a05-invite',
      kind: 'artifact-card',
      payload: {
        variant: 'invitation',
        title: '김하늘 · 이바다 결혼합니다',
        fields: [
          { fieldId: 'b456-a05-f1', label: '일시', value: '2026년 10월 3일(토) 오후 1시' },
          { fieldId: 'b456-a05-f2', label: '장소', value: '푸른숲 웨딩홀 3층 그랜드볼룸' },
        ],
        lines: [
          { lineId: 'b456-a05-l1', text: '서로 아끼며 살겠다고 약속하는 날입니다.' },
          { lineId: 'b456-a05-l2', text: '오셔서 축하해 주시면 감사하겠습니다.' },
        ],
      },
    },
    {
      blockId: 'b456-a06-obit',
      kind: 'artifact-card',
      payload: {
        variant: 'obituary',
        title: '박민수 씨 부친상',
        fields: [
          { fieldId: 'b456-a06-f1', label: '빈소', value: '한빛병원 장례식장 2호실' },
          { fieldId: 'b456-a06-f2', label: '발인', value: '2026년 11월 20일' },
          { fieldId: 'b456-a06-f3', label: '장지', value: '하늘공원추모관가족묘역동쪽언덕제일구역삼백번' },
        ],
        lines: [{ lineId: 'b456-a06-l1', text: '삼가 고인의 명복을 빕니다.' }],
      },
    },
    {
      blockId: 'b456-a07-bio',
      kind: 'artifact-card',
      payload: {
        variant: 'bio-card',
        title: '한별',
        avatarAssetId: 'b456-a07-portrait',
        fields: [{ fieldId: 'b456-a07-f1', label: '생몰', value: '1901~1975' }],
        lines: [
          { lineId: 'b456-a07-l1', text: '마을에 처음으로 학교를 세운 교육자' },
          { lineId: 'b456-a07-l2', text: '가난한 아이들에게 책과 공책을 나누어 줌' },
          { lineId: 'b456-a07-l3', text: '평생 모은 돈을 장학금으로 남김' },
        ],
      },
    },
    {
      blockId: 'b456-a08-bio-plain',
      kind: 'artifact-card',
      payload: {
        variant: 'bio-card',
        title: '가상의인물이름이아주길어서줄을넘기는경우',
        lines: [{ lineId: 'b456-a08-l1', text: '사진이 없는 인물 소개' }],
      },
    },
    {
      blockId: 'b456-a09-dict',
      kind: 'artifact-card',
      payload: {
        variant: 'dictionary-entry',
        title: '마음',
        fields: [{ fieldId: 'b456-a09-f1', label: '품사', value: '명' }],
        lines: [
          { lineId: 'b456-a09-l1', text: '사람이 느끼고 생각하는 바탕' },
          { lineId: 'b456-a09-l2', text: '어떤 일을 하려는 뜻' },
          { lineId: 'b456-a09-l3', text: '다른 사람을 생각하는 따뜻한 성질' },
        ],
      },
    },
    {
      blockId: 'b456-a10-slogan',
      kind: 'artifact-card',
      payload: {
        variant: 'ad-slogan',
        title: '깨끗한 집, 하루면 충분합니다',
        fields: [{ fieldId: 'b456-a10-f1', label: '전화', value: '1500-0000' }],
        lines: [{ lineId: 'b456-a10-l1', text: '반짝 청소 서비스' }],
      },
    },
    {
      blockId: 'b456-a11-slogan-plain',
      kind: 'artifact-card',
      payload: { variant: 'ad-slogan', title: '오늘도 안전 운전' },
    },
    {
      blockId: 'b456-a12-lyrics',
      kind: 'artifact-card',
      payload: {
        variant: 'lyrics',
        title: '봄바람 노래',
        avatarAssetId: 'b456-a12-art',
        lines: [
          { lineId: 'b456-a12-l1', text: '봄바람 살랑 불어오면' },
          { lineId: 'b456-a12-l2', text: '우리 동네 꽃이 피어요' },
          { lineId: 'b456-a12-l3', text: '친구야 손잡고 나가자' },
          { lineId: 'b456-a12-l4', text: '랄랄라랄랄라랄랄라랄랄라랄랄라랄랄라랄랄라랄랄라' },
        ],
      },
    },
    {
      blockId: 'b456-a13-survey',
      kind: 'artifact-card',
      payload: {
        variant: 'survey-form',
        title: '여가 생활에 관한 설문 조사',
        fields: [{ fieldId: 'b456-a13-f1', label: '대상', value: '20~30대 직장인' }],
        lines: [
          { lineId: 'b456-a13-l1', text: '주말에 주로 무엇을 하십니까?\n① 운동 ② 독서 ③ 여행 ④ 기타' },
          { lineId: 'b456-a13-l2', text: '그렇게 생각하는 이유는 무엇입니까?' },
          { lineId: 'b456-a13-l3', text: '여가 시간이 충분하다고 생각하십니까?\n① 그렇다 ② 보통이다 ③ 그렇지 않다' },
        ],
      },
    },
  ],
}

export const BOOK456_ARTIFACT_TRANSLATIONS_VI: Readonly<Record<string, string>> = {
  'line:b456-a01-l1': 'Từ tháng sau thư viện khu phố mở cửa đến 10 giờ tối các ngày trong tuần.',
  'line:b456-a05-l2': 'Rất mong quý vị đến chung vui.',
  'line:b456-a09-l1': 'Nền tảng nơi con người cảm nhận và suy nghĩ',
  'line:b456-a13-l1': 'Cuối tuần bạn thường làm gì?',
}
