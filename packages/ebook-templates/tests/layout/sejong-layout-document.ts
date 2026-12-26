import type { EbookAnswerState } from '../../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../../src/core/schema/index.ts'
import { SEJONG_LAYOUT_WAVE1_PAGES } from './sejong-layout-wave1-pages.ts'
import { SEJONG_LAYOUT_WAVE2_PAGES } from './sejong-layout-wave2-pages.ts'
import { SEJONG_LAYOUT_WAVE3_ANSWERS, SEJONG_LAYOUT_WAVE3_PAGES } from './sejong-layout-wave3-pages.ts'

export const SEJONG_LAYOUT_DOCUMENT: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'sejong/1',
  pages: [
    {
      pageId: 'sj-lay-01',
      pageOrder: 1,
      pageLabel: '101',
      side: 'right',
      pageKind: 'chapter-opener',
      blocks: [
        { blockId: 'sjl-title', kind: 'section-heading', payload: { level: 1, badge: '12과', title: '도서관 앞에서 친구를 기다리고 있어요' } },
        { blockId: 'sjl-pic', kind: 'illustration', payload: { assetId: 'wide', alt: '도서관 앞 풍경' } },
        {
          blockId: 'sjl-goals', kind: 'example-box', appearance: 'sj-opener-list', frame: { frameId: 'sjl-f1', kind: 'sj-plain', column: 1 },
          payload: {
            label: '목표',
            lines: [
              { lineId: 'sjl-g1', text: '장소를 말할 수 있어요.', bullet: true },
              { lineId: 'sjl-g2', text: '약속 시간을 설명할 수 있어요.', bullet: true },
              { lineId: 'sjl-g3', text: '친구에게 길 안내를 할 수 있어요.', bullet: true },
              { lineId: 'sjl-g4', text: '주말 계획을 자세히 이야기할 수 있어요.', bullet: true },
            ],
          },
        },
        {
          blockId: 'sjl-gram', kind: 'example-box', appearance: 'sj-opener-list', frame: { frameId: 'sjl-f1', kind: 'sj-plain', column: 1 },
          payload: {
            label: '문법',
            lines: [
              { lineId: 'sjl-m1', text: '-고 있다', bullet: true },
              { lineId: 'sjl-m2', text: '-(으)러 가다', bullet: true },
              { lineId: 'sjl-m3', text: '-(으)ㄹ 수 있다', bullet: true },
            ],
          },
        },
        { blockId: 'sjl-mascot', kind: 'illustration', appearance: 'sj-mascot', frame: { frameId: 'sjl-f1', kind: 'sj-plain', column: 2 }, payload: { assetId: 'thumb', alt: '마스코트' } },
        {
          blockId: 'sjl-think', kind: 'example-box', appearance: 'sj-think', frame: { frameId: 'sjl-f1', kind: 'sj-plain', column: 2 },
          payload: {
            label: '생각해 봐요',
            lines: [
              { lineId: 'sjl-t1', text: '주말에 보통 어디에서 친구를 만나요?', bullet: true },
              { lineId: 'sjl-t2', text: '자주 가는 공원이나 서점이 있어요?', bullet: true },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sj-lay-02',
      pageOrder: 2,
      pageLabel: '102',
      side: 'left',
      pageKind: 'vocab',
      blocks: [
        { blockId: 'sjl-v-mascot', kind: 'illustration', appearance: 'sj-mascot', frame: { frameId: 'sjl-vb', kind: 'sj-band' }, payload: { assetId: 'thumb', alt: '마스코트' } },
        { blockId: 'sjl-v-head', kind: 'section-heading', appearance: 'sj-part-band', frame: { frameId: 'sjl-vb', kind: 'sj-band' }, payload: { title: '어휘 및 표현' } },
        { blockId: 'sjl-c1-tab', kind: 'section-heading', appearance: 'sj-topic-tab', frame: { frameId: 'sjl-c1', kind: 'sj-topic-card' }, payload: { title: '장소' } },
        ...(['도서관', '서점', '빵집', '공원'] as const).flatMap((word, i) => [
          { blockId: `sjl-vg-${String(i)}`, kind: 'vocab-grid' as const, appearance: 'sj-vocab-rows', frame: { frameId: 'sjl-c1', kind: 'sj-topic-card', column: (i < 2 ? 1 : 2) as 1 | 2 }, payload: { entries: [{ vocabId: `sjl-v-${String(i)}`, term: word, assetId: 'wide' }] } },
          { blockId: `sjl-ve-${String(i)}`, kind: 'example-box' as const, appearance: 'sj-vocab-rows', frame: { frameId: 'sjl-c1', kind: 'sj-topic-card', column: (i < 2 ? 1 : 2) as 1 | 2 }, payload: { lines: [{ lineId: `sjl-vl-${String(i)}`, text: `내일 **${word}** 앞에서 친구를 만나요.` }] } },
        ]),
        { blockId: 'sjl-c2-tab', kind: 'section-heading', appearance: 'sj-topic-tab', frame: { frameId: 'sjl-c2', kind: 'sj-topic-card' }, payload: { title: '계절' } },
        { blockId: 'sjl-vg-4', kind: 'vocab-grid', appearance: 'sj-vocab-rows', frame: { frameId: 'sjl-c2', kind: 'sj-topic-card', column: 1 }, payload: { entries: [{ vocabId: 'sjl-v-4', term: '봄바람', assetId: 'wide' }] } },
        { blockId: 'sjl-ve-4', kind: 'example-box', appearance: 'sj-vocab-rows', frame: { frameId: 'sjl-c2', kind: 'sj-topic-card', column: 1 }, payload: { lines: [{ lineId: 'sjl-vl-4', text: '따뜻한 **봄바람**이 불어요.' }] } },
      ],
    },
    {
      pageId: 'sj-lay-03',
      pageOrder: 3,
      pageLabel: '103',
      side: 'left',
      pageKind: 'grammar',
      blocks: [
        { blockId: 'sjl-gm-mascot', kind: 'illustration', appearance: 'sj-mascot', frame: { frameId: 'sjl-gb', kind: 'sj-band' }, payload: { assetId: 'thumb', alt: '마스코트' } },
        { blockId: 'sjl-gm-head', kind: 'section-heading', appearance: 'sj-part-band', frame: { frameId: 'sjl-gb', kind: 'sj-band' }, payload: { title: '문법' } },
        { blockId: 'sjl-gtab', kind: 'section-heading', appearance: 'sj-grammar-tab', frame: { frameId: 'sjl-gc', kind: 'sj-grammar-card' }, payload: { title: '-고 있다' } },
        {
          blockId: 'sjl-gtable', kind: 'cue-table', appearance: 'sj-form-table', frame: { frameId: 'sjl-gc', kind: 'sj-grammar-card' },
          payload: { headers: ['구분', '어간', '형태'], rows: [{ lineId: 'sjl-tr1', cells: ['받침 ○', '읽다', '읽**고 있다**'] }, { lineId: 'sjl-tr2', cells: ['받침 ×', '보다', '보**고 있다**'] }, { lineId: 'sjl-tr3', cells: ['예외', '걷다', '걷**고 있다**'] }] },
        },
        { blockId: 'sjl-ptab', kind: 'section-heading', appearance: 'sj-practice-tab', payload: { title: '연습 Ⅰ' } },
        {
          blockId: 'sjl-gfill', kind: 'exercise-fill', exerciseVersion: 1,
          payload: {
            prompt: '대화를 완성하세요.', layout: 'dialogue',
            items: [{
              itemId: 'sjl-gf1', sourceLabel: '1',
              lines: [
                { lineId: 'sjl-gf1a', speaker: '가', segments: [{ kind: 'text', text: '지금 서점에서 책을 ' }, { kind: 'blank', blankId: 'sjl-gf1a-b', acceptedAnswers: ['읽고 있어요'], size: 'l' }, { kind: 'text', text: '?' }] },
                { lineId: 'sjl-gf1b', speaker: '나', segments: [{ kind: 'text', text: '네, 조용히 ' }, { kind: 'blank', blankId: 'sjl-gf1b-b', acceptedAnswers: ['읽고 있어요'], size: 'l' }, { kind: 'text', text: '.' }] },
              ],
            }],
          },
        },
      ],
    },
    {
      pageId: 'sj-lay-04',
      pageOrder: 4,
      pageLabel: '104',
      side: 'right',
      pageKind: 'practice',
      blocks: [
        {
          blockId: 'sjl-match', kind: 'exercise-match', exerciseVersion: 1,
          payload: {
            prompt: '1. 알맞은 것을 연결하세요.',
            leftItems: [{ itemId: 'sjl-m-l1', sourceLabel: '1)', label: '구름' }, { itemId: 'sjl-m-l2', sourceLabel: '2)', label: '우산' }],
            rightOptions: [{ optionId: 'sjl-m-r1', label: '①', assetId: 'wide', alt: '하늘' }, { optionId: 'sjl-m-r2', label: '②', assetId: 'wide', alt: '비' }],
            pairs: [{ itemId: 'sjl-m-l1', optionId: 'sjl-m-r1' }, { itemId: 'sjl-m-l2', optionId: 'sjl-m-r2' }],
          },
        },
        {
          blockId: 'sjl-pic-fill', kind: 'exercise-fill', appearance: 'sj-picture-cards', exerciseVersion: 1,
          payload: {
            prompt: '2. 그림을 보고 빈칸을 채우세요.',
            items: [
              { itemId: 'sjl-pf1', sourceLabel: '1)', assetId: 'wide', segments: [{ kind: 'text', text: '오늘 ' }, { kind: 'blank', blankId: 'sjl-pf1-b1', acceptedAnswers: ['도서관'], size: 'm' }, { kind: 'text', text: '에서 ' }, { kind: 'blank', blankId: 'sjl-pf1-b2', acceptedAnswers: ['공부해요'], size: 'm' }, { kind: 'text', text: '.' }] },
              { itemId: 'sjl-pf2', sourceLabel: '2)', assetId: 'wide', segments: [{ kind: 'text', text: '공원에서 ' }, { kind: 'blank', blankId: 'sjl-pf2-b1', acceptedAnswers: ['산책해요'], size: 'm' }, { kind: 'text', text: '.' }] },
            ],
          },
        },
        {
          blockId: 'sjl-choice-fill', kind: 'exercise-fill', exerciseVersion: 1,
          payload: {
            prompt: '3. 알맞은 말을 고르세요.', layout: 'dialogue',
            items: [{ itemId: 'sjl-cf1', sourceLabel: '1)', lines: [
              { lineId: 'sjl-cf1a', speaker: '가', segments: [{ kind: 'text', text: '구름' }, { kind: 'choice', choiceId: 'sjl-cf1a-c', options: [{ optionId: 'a', label: '이' }, { optionId: 'b', label: '가' }], correctOptionId: 'a' }, { kind: 'text', text: ' 참 예뻐요.' }] },
              { lineId: 'sjl-cf1b', speaker: '나', segments: [{ kind: 'text', text: '하늘' }, { kind: 'choice', choiceId: 'sjl-cf1b-c', options: [{ optionId: 'c', label: '은' }, { optionId: 'd', label: '는' }], correctOptionId: 'c' }, { kind: 'text', text: ' 정말 맑아요.' }] },
            ] }],
          },
        },
      ],
    },
    {
      pageId: 'sj-lay-05',
      pageOrder: 5,
      pageLabel: '105',
      side: 'right',
      pageKind: 'listening',
      studyGuideMode: 'after-check',
      blocks: [
        {
          blockId: 'sjl-scene', kind: 'example-box', appearance: 'sj-listening-scene',
          payload: { lines: [{ lineId: 'sjl-sc1', text: '어디 가요?', role: 'callout', assetId: 'wide' }] },
        },
        {
          blockId: 'sjl-flags', kind: 'illustration-gallery',
          payload: { columns: 2, items: [{ itemId: 'sjl-fl1', assetId: 'wide', alt: '봄', caption: '봄' }, { itemId: 'sjl-fl2', assetId: 'wide', alt: '여름', caption: '여름' }, { itemId: 'sjl-fl3', assetId: 'wide', alt: '가을', caption: '가을' }, { itemId: 'sjl-fl4', assetId: 'wide', alt: '겨울', caption: '겨울' }] },
        },
        {
          blockId: 'sjl-lset', kind: 'exercise-set', exerciseVersion: 1,
          payload: {
            parts: [
              {
                partId: 'sjl-lp1', kind: 'exercise-fill', prompt: '1. 들은 단어를 쓰세요.',
                payload: { columns: 2, materialBlockIds: ['sjl-flags'], items: [{ itemId: 'sjl-lf1', sourceLabel: '1)', assetId: 'thumb', acceptedAnswers: ['봄'] }, { itemId: 'sjl-lf2', sourceLabel: '2)', assetId: 'thumb', acceptedAnswers: ['가을'] }] },
              },
              {
                partId: 'sjl-lp2', kind: 'exercise-fill', prompt: '2. 알맞은 말을 고르세요.',
                payload: { items: [{ itemId: 'sjl-lf3', assetId: 'thumb', segments: [{ kind: 'text', text: '민지는 ' }, { kind: 'choice', choiceId: 'sjl-lc1', options: [{ optionId: 'o1', label: '학생' }, { optionId: 'o2', label: '선생님' }], correctOptionId: 'o1' }, { kind: 'text', text: '이에요.' }] }] },
              },
            ],
          },
        },
        { blockId: 'sjl-script', kind: 'page-note', appearance: 'sj-transcript', payload: { tone: 'info', title: '듣기 대본', body: '가: 어느 계절을 좋아해요?\n나: 봄을 좋아해요.' } },
      ],
    },
    {
      pageId: 'sj-lay-06',
      pageOrder: 6,
      pageLabel: '106',
      side: 'right',
      pageKind: 'reading',
      blocks: [
        {
          blockId: 'sjl-cg', kind: 'exercise-fill', exerciseVersion: 1,
          payload: {
            prompt: '1. 글을 읽고 답하세요.', surface: 'sj-char-grid',
            items: [
              { itemId: 'sjl-cg1', sourceLabel: '1)', prompt: '하늘이는 어디에 가요?', flagCode: 'kr', segments: [{ kind: 'text', text: '하늘이는 ' }, { kind: 'blank', blankId: 'sjl-cg1-b', acceptedAnswers: ['아르헨티나'], size: 'xs' }, { kind: 'text', text: '에 가요.' }] },
              { itemId: 'sjl-cg2', sourceLabel: '2)', prompt: '민수는 어디에서 공부해요?', flagCode: 'us', segments: [{ kind: 'text', text: '민수는 주말에 ' }, { kind: 'blank', blankId: 'sjl-cg2-b', acceptedAnswers: ['도서관'], size: 'm' }, { kind: 'text', text: '에서 공부해요.' }] },
              { itemId: 'sjl-cg3', sourceLabel: '3)', prompt: '하늘이는 어디에서 산책해요?', flagCode: 'vn', segments: [{ kind: 'text', text: '하늘이는 ' }, { kind: 'blank', blankId: 'sjl-cg3-b', acceptedAnswers: ['시립공원'], size: 'l' }, { kind: 'text', text: ' 앞에서 산책해요.' }] },
            ],
          },
        },
        {
          blockId: 'sjl-ox', kind: 'exercise-choice', appearance: 'sj-ox', exerciseVersion: 1,
          payload: {
            prompt: '2. 맞으면 ○, 틀리면 ×를 고르세요.',
            items: [{ itemId: 'sjl-ox1', sourceLabel: '1)', prompt: '하늘이는 주말마다 도서관에서 친구하고 같이 한국어와 영어를 공부해요.', choiceLayout: 'row', options: [{ optionId: 'sjl-ox1-o', label: '○' }, { optionId: 'sjl-ox1-x', label: '×' }], correctOptionIds: ['sjl-ox1-o'] }],
          },
        },
      ],
    },
    {
      pageId: 'sj-lay-07',
      pageOrder: 7,
      pageLabel: '107',
      side: 'left',
      pageKind: 'task',
      blocks: [
        { blockId: 'sjl-spk-tab', kind: 'section-heading', appearance: 'sj-task-tab', frame: { frameId: 'sjl-tf1', kind: 'sj-task-card' }, payload: { title: '말하기' } },
        { blockId: 'sjl-phone', kind: 'speaking-drill', frame: { frameId: 'sjl-tf1', kind: 'sj-task-card' }, payload: { variant: 'sj-phone', prompt: '1. 친구와 이야기해 보세요.', modelLines: [{ lineId: 'sjl-ph1', text: '어디에 가고 있어요?' }, { lineId: 'sjl-ph2', text: '도서관에 가요.' }] } },
        { blockId: 'sjl-wr-tab', kind: 'section-heading', appearance: 'sj-task-tab', frame: { frameId: 'sjl-tf2', kind: 'sj-task-card' }, payload: { title: '쓰기' } },
        { blockId: 'sjl-model', kind: 'example-box', appearance: 'sj-model', frame: { frameId: 'sjl-tf2', kind: 'sj-task-card' }, payload: { label: '보기', lines: [{ lineId: 'sjl-md1', text: '오늘은 날씨가 맑아서 공원에서 산책해요.', assetId: 'wide' }] } },
        { blockId: 'sjl-write', kind: 'exercise-write', appearance: 'sj-unnumbered', exerciseVersion: 1, frame: { frameId: 'sjl-tf2', kind: 'sj-task-card' }, payload: { prompt: '1. 오늘 계획을 써 보세요.', surface: 'notebook', items: [{ itemId: 'sjl-w1' }] } },
      ],
    },
    ...SEJONG_LAYOUT_WAVE1_PAGES,
    ...SEJONG_LAYOUT_WAVE2_PAGES,
    ...SEJONG_LAYOUT_WAVE3_PAGES,
  ],
}

export const SEJONG_LAYOUT_TRANSLATIONS_VI: Readonly<Record<string, string>> = {
  'block:sjl-title': 'Tôi đang đợi bạn trước thư viện thành phố',
  'line:sjl-g1': 'Có thể nói được tên các địa điểm quen thuộc.',
  'line:sjl-g2': 'Có thể giải thích thời gian hẹn gặp.',
  'line:sjl-g3': 'Có thể chỉ đường cho bạn bè.',
  'line:sjl-g4': 'Có thể kể chi tiết về kế hoạch cuối tuần.',
  'line:sjl-m1': 'Đang làm một hành động nào đó',
  'line:sjl-m2': 'Đi đâu để làm việc gì',
  'line:sjl-m3': 'Có thể làm việc gì đó',
  'line:sjl-t1': 'Cuối tuần bạn thường gặp bạn ở đâu?',
  'line:sjl-t2': 'Bạn có công viên hay hiệu sách hay đến không?',
  'block:sjl-v-head': 'Từ vựng và biểu hiện',
  'block:sjl-c1-tab': 'Địa điểm',
  'block:sjl-c2-tab': 'Mùa',
  'vocab:sjl-v-0': 'Thư viện',
  'vocab:sjl-v-1': 'Hiệu sách',
  'vocab:sjl-v-2': 'Tiệm bánh',
  'vocab:sjl-v-3': 'Công viên',
  'vocab:sjl-v-4': 'Gió xuân',
  'line:sjl-vl-0': 'Ngày mai tôi gặp bạn trước thư viện.',
  'line:sjl-vl-1': 'Ngày mai tôi gặp bạn trước hiệu sách.',
  'line:sjl-vl-2': 'Ngày mai tôi gặp bạn trước tiệm bánh.',
  'line:sjl-vl-3': 'Ngày mai tôi gặp bạn trước công viên.',
  'line:sjl-vl-4': 'Gió xuân ấm áp đang thổi.',
  'block:sjl-gm-head': 'Ngữ pháp',
  'block:sjl-gtab': 'đang làm',
  'prompt:sjl-gfill': 'Hãy hoàn thành đoạn hội thoại.',
  'line:sjl-gf1a': 'Bây giờ bạn đang ___ sách ở hiệu sách phải không?',
  'line:sjl-gf1b': 'Vâng, tôi đang ___ một cách yên tĩnh.',
  'prompt:sjl-match': 'Hãy nối với đáp án đúng.',
  'prompt:sjl-pic-fill': 'Hãy nhìn tranh và điền vào chỗ trống.',
  'item:sjl-pf1': 'Hôm nay tôi ___ ở ___.',
  'item:sjl-pf2': 'Tôi ___ ở công viên.',
  'prompt:sjl-choice-fill': 'Hãy chọn từ thích hợp.',
  'line:sjl-cf1a': 'Đám mây ___ thật đẹp.',
  'line:sjl-sc1': 'Bạn đi đâu vậy?',
  'item:sjl-fl1': 'Mùa xuân',
  'item:sjl-fl2': 'Mùa hè',
  'item:sjl-fl3': 'Mùa thu',
  'item:sjl-fl4': 'Mùa đông',
  'prompt:sjl-cg': 'Hãy đọc đoạn văn và trả lời.',
  'itemPrompt:sjl-cg:sjl-cg1': 'Haneul đi đến đâu?',
  'item:sjl-cg1': 'Haneul đi đến ___.',
  'prompt:sjl-ox': 'Đúng chọn ○, sai chọn ×.',
  'itemPrompt:sjl-ox:sjl-ox1': 'Haneul cuối tuần nào cũng học tiếng Hàn và tiếng Anh cùng bạn tại thư viện.',
  'block:sjl-spk-tab': 'Nói',
  'prompt:sjl-phone': 'Hãy trò chuyện cùng bạn.',
  'line:sjl-ph1': 'Bạn đang đi đâu vậy?',
  'line:sjl-ph2': 'Tôi đi thư viện.',
  'block:sjl-wr-tab': 'Viết',
  'label:sjl-model': 'Ví dụ',
  'line:sjl-md1': 'Hôm nay trời quang nên tôi đi dạo ở công viên.',
  'prompt:sjl-write': 'Hãy viết kế hoạch hôm nay của bạn.',
}

export const SEJONG_LAYOUT_WRONG_ANSWERS: Readonly<Record<string, EbookAnswerState>> = {
  'sjl-gfill:sjl-gf1a-b': { value: { kind: 'text', value: '오답' }, exerciseVersion: 1, checked: true },
  'sjl-match:sjl-m-l1': { value: { kind: 'match', optionId: 'sjl-m-r2' }, exerciseVersion: 1, checked: true },
  'sjl-match:sjl-m-l2': { value: { kind: 'match', optionId: 'sjl-m-r1' }, exerciseVersion: 1, checked: true },
  'sjl-pic-fill:sjl-pf1-b1': { value: { kind: 'text', value: '오답' }, exerciseVersion: 1, checked: true },
  'sjl-pic-fill:sjl-pf1-b2': { value: { kind: 'text', value: '오답' }, exerciseVersion: 1, checked: true },
  'sjl-choice-fill:sjl-cf1a-c': { value: { kind: 'choice', optionIds: ['b'] }, exerciseVersion: 1, checked: true },
  'sjl-lset:sjl-lf1': { value: { kind: 'text', value: '오답' }, exerciseVersion: 1, checked: true },
  'sjl-lset:sjl-lf2': { value: { kind: 'text', value: '오답' }, exerciseVersion: 1, checked: true },
  'sjl-lset:sjl-lc1': { value: { kind: 'choice', optionIds: ['o2'] }, exerciseVersion: 1, checked: true },
  'sjl-cg:sjl-cg1-b': { value: { kind: 'text', value: '오답' }, exerciseVersion: 1, checked: true },
  'sjl-ox:sjl-ox1': { value: { kind: 'choice', optionIds: ['sjl-ox1-x'] }, exerciseVersion: 1, checked: true },
  ...SEJONG_LAYOUT_WAVE3_ANSWERS,
}
