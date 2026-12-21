import type { EbookChapterDocument } from '../src/core/schema/index.ts'

type EbookPage = EbookChapterDocument['pages'][number]

export const BOOK3_ARTIFACT_PAGE: EbookPage = {
  pageId: 'b3-p90-artifacts',
  pageOrder: 90,
  pageLabel: 'Tư liệu Tập 3',
  side: 'right',
  pageKind: 'reading-page',
  blocks: [
    {
      blockId: 'b3-a00-head',
      kind: 'section-heading',
      payload: { title: '읽기', subtitle: 'Tư liệu thực tế (bản mẫu tự biên soạn)', level: 2 },
    },
    {
      blockId: 'b3-a01-board',
      kind: 'artifact-card',
      payload: {
        variant: 'web-board',
        title: '도서관 이용 시간 변경 안내',
        fields: [
          { fieldId: 'b3-a01-f1', label: '작성일', value: '2026.03.02' },
          { fieldId: 'b3-a01-f2', label: '작성자', value: '관리실' },
          { fieldId: 'b3-a01-f3', label: '조회', value: '128' },
        ],
        lines: [
          { lineId: 'b3-a01-l1', text: '다음 주 월요일부터 도서관이 **오전 9시**에 문을 엽니다.' },
          { lineId: 'b3-a01-l2', text: '주말에는 오후 5시까지 이용할 수 있습니다.' },
        ],
      },
    },
    {
      blockId: 'b3-a02-qa',
      kind: 'artifact-card',
      payload: {
        variant: 'qa-post',
        title: '자전거를 어디에 세워요?',
        fields: [{ fieldId: 'b3-a02-f1', label: '답변', value: '1개' }],
        lines: [
          { lineId: 'b3-a02-l1', text: '학교 앞에 자전거를 세울 곳이 있어요?' },
          { lineId: 'b3-a02-l2', text: '정문 옆 주차장에 세우면 돼요. 밤에는 문을 잠그니까 조심하세요.' },
        ],
      },
    },
    {
      blockId: 'b3-a03-mail',
      kind: 'artifact-card',
      payload: {
        variant: 'email',
        title: '모임 장소를 바꿨어요',
        fields: [
          { fieldId: 'b3-a03-f1', label: '보낸 사람', value: '민지' },
          { fieldId: 'b3-a03-f2', label: '받는 사람', value: '동아리 회원' },
        ],
        lines: [
          { lineId: 'b3-a03-l1', text: '안녕하세요. 이번 모임은 2층 회의실에서 해요.' },
          { lineId: 'b3-a03-l2', text: '> 모임은 몇 시에 시작해요?' },
          { lineId: 'b3-a03-l3', text: '저녁 7시에 시작하니까 늦지 마세요.' },
        ],
      },
    },
    {
      blockId: 'b3-a04-flyer',
      kind: 'artifact-card',
      payload: {
        variant: 'flyer',
        title: '주말 요리 동아리 회원 모집',
        fields: [
          { fieldId: 'b3-a04-f1', label: '언제', value: '매주 토요일 오후 2시' },
          { fieldId: 'b3-a04-f2', label: '어디', value: '학생회관 요리실' },
        ],
        lines: [
          { lineId: 'b3-a04-l1', text: '요리를 못해도 괜찮아요.' },
          { lineId: 'b3-a04-l2', text: '재료비는 한 번에 오천 원이에요.' },
        ],
      },
    },
    {
      blockId: 'b3-a05-recipe',
      kind: 'artifact-card',
      payload: {
        variant: 'recipe-card',
        title: '간단한 계란밥',
        fields: [
          { fieldId: 'b3-a05-f1', label: '밥', value: '1공기' },
          { fieldId: 'b3-a05-f2', label: '계란', value: '2개' },
          { fieldId: 'b3-a05-f3', label: '간장', value: '1숟가락' },
        ],
        lines: [
          { lineId: 'b3-a05-l1', text: '계란을 프라이팬에 굽습니다.' },
          { lineId: 'b3-a05-l2', text: '밥 위에 계란을 올립니다.' },
          { lineId: 'b3-a05-l3', text: '간장을 넣고 잘 섞어서 먹습니다.' },
        ],
      },
    },
    {
      blockId: 'b3-a06-menu',
      kind: 'artifact-card',
      payload: {
        variant: 'menu-board',
        title: '오늘의 메뉴',
        fields: [
          { fieldId: 'b3-a06-f1', label: '김밥', value: '3,000원' },
          { fieldId: 'b3-a06-f2', label: '라면', value: '4,000원' },
          { fieldId: 'b3-a06-f3', label: '비빔밥', value: '7,500원' },
          { fieldId: 'b3-a06-f4', label: '세트 메뉴 (김밥 + 라면 + 음료)', value: '9,500원 · Giá một phần đã gồm thuế, mang về thêm 500원' },
        ],
        lines: [{ lineId: 'b3-a06-l1', text: '포장도 됩니다.' }],
      },
    },
    {
      blockId: 'b3-a07-receipt',
      kind: 'artifact-card',
      payload: {
        variant: 'receipt',
        title: '거래 명세표',
        fields: [
          { fieldId: 'b3-a07-f1', label: '거래 종류', value: '출금' },
          { fieldId: 'b3-a07-f2', label: '금액', value: '50,000원' },
          { fieldId: 'b3-a07-f3', label: '수수료', value: '0원' },
        ],
        lines: [{ lineId: 'b3-a07-l1', text: '이용해 주셔서 감사합니다.' }],
      },
    },
    {
      blockId: 'b3-a08-form',
      kind: 'artifact-card',
      payload: {
        variant: 'bank-form',
        title: '통장 개설 신청서',
        fields: [
          { fieldId: 'b3-a08-f1', label: 'ⓐ 이름', value: '응우옌 반 안' },
          { fieldId: 'b3-a08-f2', label: 'ⓑ 연락처', value: '010-0000-0000' },
          { fieldId: 'b3-a08-f3', label: 'ⓒ 사용 목적', value: '월급 받기' },
        ],
        lines: [{ lineId: 'b3-a08-l1', text: '외국인은 외국인 등록증을 같이 내 주세요.' }],
      },
    },
    {
      blockId: 'b3-a09-ad',
      kind: 'artifact-card',
      payload: {
        variant: 'classified-ad',
        title: '책상 팝니다',
        avatarAssetId: 'b3-a09-desk',
        fields: [
          { fieldId: 'b3-a09-f1', label: '가격', value: '20,000원' },
          { fieldId: 'b3-a09-f2', label: '상태', value: '거의 새것' },
        ],
        lines: [{ lineId: 'b3-a09-l1', text: '이사 때문에 팝니다. 직접 가지러 오세요.' }],
      },
    },
    {
      blockId: 'b3-a09b-ad',
      kind: 'artifact-card',
      payload: {
        variant: 'classified-ad',
        title: '자전거 같이 탈 사람 구해요',
        fields: [{ fieldId: 'b3-a09b-f1', label: '언제', value: '토요일 아침' }],
        lines: [{ lineId: 'b3-a09b-l1', text: '한강 공원에서 같이 자전거를 타요.' }],
      },
    },
    {
      blockId: 'b3-a10-job',
      kind: 'artifact-card',
      payload: {
        variant: 'job-posting',
        title: '카페 직원 구함',
        fields: [
          { fieldId: 'b3-a10-f1', label: '시간', value: '평일 오전 8시~12시' },
          { fieldId: 'b3-a10-f2', label: '시급', value: '협의' },
        ],
        lines: [
          { lineId: 'b3-a10-l1', text: '한국어로 주문을 받을 수 있는 분' },
          { lineId: 'b3-a10-l2', text: '3개월 이상 일할 수 있는 분' },
        ],
      },
    },
    {
      blockId: 'b3-a11-diary',
      kind: 'artifact-card',
      payload: {
        variant: 'diary',
        title: '비 오는 날',
        fields: [{ fieldId: 'b3-a11-f1', label: '날짜', value: '4월 10일' }],
        lines: [
          { lineId: 'b3-a11-l1', text: '오늘은 하루 종일 비가 왔다.' },
          { lineId: 'b3-a11-l2', text: '우산이 없어서 친구와 같이 썼다.' },
          { lineId: 'b3-a11-l3', text: '집에 와서 따뜻한 차를 마셨다.' },
        ],
      },
    },
    {
      blockId: 'b3-a12-movie',
      kind: 'artifact-card',
      payload: {
        variant: 'movie-card',
        title: '바다의 여름',
        avatarAssetId: 'b3-a12-poster',
        fields: [
          { fieldId: 'b3-a12-f1', label: '장르', value: '가족, 드라마' },
          { fieldId: 'b3-a12-f2', label: '상영 시간', value: '112분' },
          { fieldId: 'b3-a12-f3', label: '관객 평점', value: '8.6/10' },
        ],
        lines: [{ lineId: 'b3-a12-l1', text: '바닷가 마을로 이사 간 가족의 이야기입니다.' }],
      },
    },
  ],
}

export const BOOK3_ARTIFACT_TRANSLATIONS_VI: Readonly<Record<string, string>> = {
  'line:b3-a01-l1': 'Từ thứ Hai tuần sau thư viện mở cửa lúc 9 giờ sáng.',
  'line:b3-a03-l2': 'Buổi họp bắt đầu lúc mấy giờ?',
  'line:b3-a11-l1': 'Hôm nay trời mưa cả ngày.',
}
