import type { EbookChapterDocument } from '../src/core/schema/index.ts'

export const KOREAN_GENERAL_UNIT1_DOCUMENT: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  direction: 'ltr',
  pages: [
    {
      pageId: 'u1-p01-opener',
      pageOrder: 1,
      pageLabel: '',
      side: 'right',
      pageKind: 'chapter-opener',
      blocks: [
        {
          blockId: 'u1-b01-head',
          region: 'header',
          kind: 'section-heading',
          payload: {
            badge: '01',
            title: '소개',
            subtitle: 'GIỚI THIỆU (BẢN MẪU PILOT TỰ BIÊN SOẠN)',
            level: 1,
          },
        },
        {
          blockId: 'u1-b02-hero',
          region: 'main',
          kind: 'illustration',
          payload: {
            assetId: 'pilot-u1-hero',
            alt: 'Hai bạn sinh viên Việt Nam và Hàn Quốc mỉm cười chào hỏi nhau trong sân trường đại học',
            caption: 'Cảnh chào hỏi lần đầu tại khu học xá',
          },
        },
        {
          blockId: 'u1-b03-goals',
          region: 'footer',
          kind: 'page-note',
          payload: {
            tone: 'info',
            title: 'MỤC TIÊU BÀI HỌC',
            body: '• Kỹ năng: Chào hỏi, tự giới thiệu tên, quốc tịch và nghề nghiệp.\n• Từ vựng: Quốc gia, nghề nghiệp, lời chào cơ bản.\n• Ngữ pháp: Danh từ + 입니다 / 입니까, trợ từ chủ đề 은/는.\n• Văn hoá: Phép lịch sự khi chào hỏi lần đầu.',
          },
        },
      ],
    },
    {
      pageId: 'u1-p02-vocab',
      pageOrder: 2,
      pageLabel: '32',
      side: 'left',
      pageKind: 'vocab-page',
      blocks: [
        {
          blockId: 'u1-b04-vhead',
          kind: 'section-heading',
          payload: { title: '기본 어휘', subtitle: 'Từ vựng cơ bản', level: 2 },
        },
        {
          blockId: 'u1-b05-vcat1',
          kind: 'section-heading',
          payload: { title: '나라', subtitle: 'Quốc gia', level: 3 },
        },
        {
          blockId: 'u1-b06-vgrid1',
          kind: 'vocab-grid',
          payload: {
            columns: 2,
            entries: [
              { vocabId: 'u1-v-kr', term: '한국', romanization: 'hanguk', audioCue: { cueId: 'u1-c-v1', assetId: 'pilot-audio-v', startMs: 0, endMs: 900 }, srsEligible: true },
              { vocabId: 'u1-v-vn', term: '베트남', romanization: 'beteunam', audioCue: { cueId: 'u1-c-v2', assetId: 'pilot-audio-v', startMs: 1000, endMs: 2000 }, srsEligible: true },
              { vocabId: 'u1-v-jp', term: '일본', romanization: 'ilbon', audioCue: { cueId: 'u1-c-v3', assetId: 'pilot-audio-v', startMs: 2100, endMs: 3000 }, srsEligible: true },
              { vocabId: 'u1-v-us', term: '미국', romanization: 'miguk', audioCue: { cueId: 'u1-c-v4', assetId: 'pilot-audio-v', startMs: 3100, endMs: 4000 }, srsEligible: true },
            ],
          },
        },
        {
          blockId: 'u1-b07-vcat2',
          kind: 'section-heading',
          payload: { title: '직업', subtitle: 'Nghề nghiệp', level: 3 },
        },
        {
          blockId: 'u1-b08-vgrid2',
          kind: 'vocab-grid',
          payload: {
            columns: 2,
            entries: [
              { vocabId: 'u1-v-stu', term: '학생', romanization: 'haksaeng', srsEligible: true },
              { vocabId: 'u1-v-off', term: '회사원', romanization: 'hoesawon', srsEligible: true },
              { vocabId: 'u1-v-tea', term: '선생님', romanization: 'seonsaengnim', srsEligible: true },
              { vocabId: 'u1-v-doc', term: '의사', romanization: 'uisa', srsEligible: true },
            ],
          },
        },
      ],
    },
    {
      pageId: 'u1-p03-grammar',
      pageOrder: 3,
      pageLabel: 'Bài 01 · 34',
      side: 'right',
      pageKind: 'grammar-page',
      blocks: [
        {
          blockId: 'u1-b09-ghead',
          kind: 'section-heading',
          payload: { title: '기본 문법', subtitle: 'Ngữ pháp cơ bản', level: 2 },
        },
        {
          blockId: 'u1-b10-g1',
          kind: 'grammar-box',
          payload: {
            title: '• 입니다 (là...)',
            pattern: 'Danh từ + 입니다',
            explanation: 'Đuôi câu trần thuật trang trọng gắn trực tiếp sau danh từ để giới thiệu tên, quốc tịch hoặc nghề nghiệp.',
            examples: [
              { lineId: 'u1-l-g1', text: '저는 민지입니다.' },
              { lineId: 'u1-l-g2', text: '베트남 사람입니다.' },
              { lineId: 'u1-l-g3', text: '대학생입니다.' },
            ],
          },
        },
        {
          blockId: 'u1-b11-g2',
          kind: 'grammar-box',
          payload: {
            title: '• 은/는 (trợ từ chủ đề)',
            pattern: 'Danh từ có patchim + 은 / không có patchim + 는',
            explanation: 'Gắn sau danh từ để đánh dấu chủ thể được nhắc tới trong câu.',
            examples: [
              { lineId: 'u1-l-g4', text: '제 이름은 하린입니다.' },
              { lineId: 'u1-l-g5', text: '민수 씨는 회사원입니까?' },
            ],
          },
        },
      ],
    },
    {
      pageId: 'u1-p04-speaking',
      pageOrder: 4,
      pageLabel: 'Bài 01 · 35',
      side: 'right',
      pageKind: 'speaking-page',
      blocks: [
        {
          blockId: 'u1-b12-shead',
          kind: 'section-heading',
          payload: { title: '말하기', subtitle: 'Nói', level: 2 },
        },
        {
          blockId: 'u1-b13-sstep1',
          kind: 'section-heading',
          payload: { badge: '1', title: '알아봅시다', subtitle: 'Làm quen', level: 2 },
        },
        {
          blockId: 'u1-b14-smatch',
          kind: 'exercise-match',
          exerciseVersion: 1,
          payload: {
            prompt: '1. Nối lời chào tiếng Hàn với tình huống tương ứng.',
            leftItems: [
              { itemId: 'u1-sm-1', label: '안녕하세요?' },
              { itemId: 'u1-sm-2', label: '안녕히 가세요.' },
              { itemId: 'u1-sm-3', label: '안녕히 계세요.' },
            ],
            rightOptions: [
              { optionId: 'u1-smo-1', label: 'Chào khi gặp mặt' },
              { optionId: 'u1-smo-2', label: 'Chào người ra về' },
              { optionId: 'u1-smo-3', label: 'Chào người ở lại' },
            ],
            pairs: [
              { itemId: 'u1-sm-1', optionId: 'u1-smo-1' },
              { itemId: 'u1-sm-2', optionId: 'u1-smo-2' },
              { itemId: 'u1-sm-3', optionId: 'u1-smo-3' },
            ],
          },
        },
        {
          blockId: 'u1-b15-sstep2',
          kind: 'section-heading',
          payload: { badge: '2', title: '이야기해 봅시다', subtitle: 'Luyện tập', level: 2 },
        },
        {
          blockId: 'u1-b16-sexample',
          kind: 'example-box',
          payload: {
            label: '<Mẫu>',
            lines: [
              { lineId: 'u1-l-ex1', speaker: '하린', text: '안녕하세요? 제 이름은 하린입니다.' },
              { lineId: 'u1-l-ex2', speaker: '지훈', text: '반갑습니다. 저는 지훈입니다. 한국 사람입니다.' },
            ],
          },
        },
      ],
    },
    {
      pageId: 'u1-p05-listening',
      pageOrder: 5,
      pageLabel: '40',
      side: 'left',
      pageKind: 'listening-page',
      blocks: [
        {
          blockId: 'u1-b17-lhead',
          kind: 'section-heading',
          payload: { title: '듣기', subtitle: 'Nghe', level: 2 },
        },
        {
          blockId: 'u1-b18-ldial',
          kind: 'dialogue',
          payload: {
            title: 'Hội thoại mẫu (Audio Track 01)',
            audioCue: {
              cueId: 'u1-c-dial-all',
              assetId: 'pilot-audio-dial',
              transcriptFallback: '하린: 안녕하세요? 저는 하린입니다. / 지훈: 네, 안녕하세요. 저는 지훈입니다.',
            },
            speakers: [
              { speakerId: 'u1-spk-1', name: '하린' },
              { speakerId: 'u1-spk-2', name: '지훈' },
            ],
            lines: [
              { lineId: 'u1-l-d1', speakerId: 'u1-spk-1', text: '안녕하세요? 저는 하린입니다.', audioCue: { cueId: 'u1-c-d1', assetId: 'pilot-audio-dial', startMs: 0, endMs: 2100 } },
              { lineId: 'u1-l-d2', speakerId: 'u1-spk-2', text: '반갑습니다. 저는 한국어 선생님입니다.', audioCue: { cueId: 'u1-c-d2', assetId: 'pilot-audio-dial', startMs: 2200, endMs: 4600 } },
            ],
          },
        },
        {
          blockId: 'u1-b19-lfill',
          kind: 'exercise-fill',
          exerciseVersion: 1,
          payload: {
            prompt: 'Điền từ thích hợp vào chỗ trống theo hội thoại trên.',
            wordBank: ['선생님', '학생', '베트남'],
            items: [
              { itemId: 'u1-lf-1', promptBefore: '지훈 씨는 한국어 ', promptAfter: '입니다.', acceptedAnswers: ['선생님'] },
            ],
          },
        },
        {
          blockId: 'u1-b19b-lmatch',
          kind: 'exercise-match',
          exerciseVersion: 1,
          payload: {
            prompt: 'Nghe và nối tên người với nghề nghiệp của họ.',
            audioCue: { cueId: 'u1-c-match-groups', assetId: 'pilot-audio-dial', label: 'CD1 TRACK 08' },
            leftItems: [
              { itemId: 'u1-lm-g1-1', label: '최정우' },
              { itemId: 'u1-lm-g1-2', label: '만' },
              { itemId: 'u1-lm-g2-1', label: '박수빈' },
              { itemId: 'u1-lm-g2-2', label: '화' },
            ],
            rightOptions: [
              { optionId: 'u1-lm-g1-a', label: 'ⓐ', assetId: 'pilot-occ-teacher-man' },
              { optionId: 'u1-lm-g1-b', label: 'ⓑ', assetId: 'pilot-occ-student-man' },
              { optionId: 'u1-lm-g1-c', label: 'ⓒ', assetId: 'pilot-occ-office-worker' },
              { optionId: 'u1-lm-g2-a', label: 'ⓐ', assetId: 'pilot-occ-teacher' },
              { optionId: 'u1-lm-g2-b', label: 'ⓑ', assetId: 'pilot-occ-doctor-woman' },
              { optionId: 'u1-lm-g2-c', label: 'ⓒ', assetId: 'pilot-occ-office-worker-woman' },
            ],
            pairs: [
              { itemId: 'u1-lm-g1-1', optionId: 'u1-lm-g1-c' },
              { itemId: 'u1-lm-g1-2', optionId: 'u1-lm-g1-b' },
              { itemId: 'u1-lm-g2-1', optionId: 'u1-lm-g2-a' },
              { itemId: 'u1-lm-g2-2', optionId: 'u1-lm-g2-b' },
            ],
            groups: [
              { itemIds: ['u1-lm-g1-1', 'u1-lm-g1-2'], optionIds: ['u1-lm-g1-a', 'u1-lm-g1-b', 'u1-lm-g1-c'] },
              { itemIds: ['u1-lm-g2-1', 'u1-lm-g2-2'], optionIds: ['u1-lm-g2-a', 'u1-lm-g2-b', 'u1-lm-g2-c'] },
            ],
          },
        },
      ],
    },
    {
      pageId: 'u1-p06-reading',
      pageOrder: 6,
      pageLabel: 'Bài 01 · 43',
      side: 'right',
      pageKind: 'reading-page',
      blocks: [
        {
          blockId: 'u1-b20-rhead',
          kind: 'section-heading',
          payload: { badge: '2', title: '읽어 봅시다', subtitle: 'Luyện đọc', level: 2 },
        },
        {
          blockId: 'u1-b21-rpass',
          kind: 'reading-passage',
          payload: {
            title: 'Giới thiệu thành viên câu lạc bộ',
            paragraphs: [
              { lineId: 'u1-l-r1', text: '안녕하세요? 제 이름은 김서연입니다. 한국 사람입니다. 저는 회사원입니다.' },
              { lineId: 'u1-l-r2', text: '안녕하십니까? 저는 응우옌 안입니다. 베트남 사람입니다. 대학교 학생입니다.' },
            ],
          },
        },
        {
          blockId: 'u1-b22-rchoice',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: '1. Đánh dấu O (Đúng) hoặc X (Sai).',
            items: [
              {
                itemId: 'u1-rc-1',
                prompt: '김서연 씨는 의사입니다.',
                options: [
                  { optionId: 'u1-rco-1o', label: 'O (Đúng)' },
                  { optionId: 'u1-rco-1x', label: 'X (Sai)' },
                ],
                correctOptionIds: ['u1-rco-1x'],
              },
              {
                itemId: 'u1-rc-2',
                prompt: '응우옌 안 씨는 대학생입니다.',
                options: [
                  { optionId: 'u1-rco-2o', label: 'O (Đúng)' },
                  { optionId: 'u1-rco-2x', label: 'X (Sai)' },
                ],
                correctOptionIds: ['u1-rco-2o'],
              },
            ],
          },
        },
        {
          blockId: 'u1-b23-rtable',
          kind: 'cue-table',
          payload: {
            caption: '2. Bảng tóm tắt thông tin nhân vật',
            headers: ['이름 (Tên)', '국적 (Quốc tịch)', '직업 (Nghề nghiệp)'],
            rows: [
              { lineId: 'u1-l-rt1', cells: ['김서연', '한국', '회사원'] },
              { lineId: 'u1-l-rt2', cells: ['응우옌 안', '베트남', '대학생'] },
            ],
          },
        },
      ],
    },
    {
      pageId: 'u1-p07-writing',
      pageOrder: 7,
      pageLabel: 'Bài 01 · 47',
      side: 'right',
      pageKind: 'writing-page',
      blocks: [
        {
          blockId: 'u1-b24-whead',
          kind: 'section-heading',
          payload: { title: '쓰기', subtitle: 'Viết', level: 2 },
        },
        {
          blockId: 'u1-b25-worder',
          kind: 'exercise-order',
          exerciseVersion: 1,
          payload: {
            prompt: '1. Sắp xếp các từ thành câu giới thiệu hoàn chỉnh.',
            items: [
              {
                itemId: 'u1-wo-1',
                tokens: [
                  { optionId: 'u1-wot-1', text: '저는' },
                  { optionId: 'u1-wot-2', text: '베트남' },
                  { optionId: 'u1-wot-3', text: '사람입니다.' },
                ],
                correctOrders: [['u1-wot-1', 'u1-wot-2', 'u1-wot-3']],
              },
            ],
          },
        },
        {
          blockId: 'u1-b26-wwrite',
          kind: 'exercise-write',
          exerciseVersion: 1,
          payload: {
            prompt: '2. Viết một đoạn ngắn (3–4 câu) tự giới thiệu về bản thân bạn bằng tiếng Hàn.',
            items: [
              { itemId: 'u1-ww-1', prompt: 'Đoạn giới thiệu của bạn:', minChars: 10 },
            ],
          },
        },
      ],
    },
    {
      pageId: 'u1-p08-pronunciation',
      pageOrder: 8,
      pageLabel: '48',
      side: 'left',
      pageKind: 'pronunciation-page',
      blocks: [
        {
          blockId: 'u1-b27-phead',
          kind: 'section-heading',
          payload: { title: '발음', subtitle: 'Phát âm', level: 2 },
        },
        {
          blockId: 'u1-b28-pcustom',
          kind: 'custom',
          payload: {
            customTypeId: 'korean-general/book-1:pronunciation-rule-box',
            payloadVersion: 1,
            fallbackText: 'Quy tắc nối âm: Khi âm tiết trước kết thúc bằng phụ âm cuối và âm tiết sau bắt đầu bằng nguyên âm, phụ âm cuối được đọc nối sang âm tiết sau (ví dụ: 한국어 [한구거]).',
            data: {
              tabLabel: 'Quy tắc phát âm',
              ruleText: 'Khi âm tiết trước kết thúc bằng phụ âm cuối (patchim) và âm tiết tiếp theo bắt đầu bằng nguyên âm (ㅇ), phụ âm cuối được đọc nối sang làm phụ âm đầu của âm tiết sau.',
              examples: [
                { written: '한국어', spoken: '한구거' },
                { written: '이 사람은', spoken: '이 사라믄' },
                { written: '직업이', spoken: '지거비' },
              ],
            },
          },
        },
      ],
    },
    {
      pageId: 'u1-p09-culture-glossary',
      pageOrder: 9,
      pageLabel: '50',
      side: 'left',
      pageKind: 'glossary-page',
      blocks: [
        {
          blockId: 'u1-b29-chead',
          kind: 'section-heading',
          payload: { title: '문화', subtitle: 'Văn hoá', level: 2 },
        },
        {
          blockId: 'u1-b30-cnote',
          kind: 'page-note',
          payload: {
            tone: 'culture',
            title: 'Phép chào hỏi tại Hàn Quốc',
            body: 'Trong giao tiếp hằng ngày, người Hàn Quốc thường cúi đầu nhẹ khi chào bạn bè hoặc đồng nghiệp và cúi sâu hơn với người lớn tuổi. Khi trao danh thiếp hoặc bắt tay trong công việc, dùng hai tay thể hiện sự tôn trọng.',
          },
        },
        {
          blockId: 'u1-b31-ghead2',
          kind: 'section-heading',
          payload: { title: '새 단어', subtitle: 'Từ mới', level: 2 },
        },
        {
          blockId: 'u1-b32-gloss',
          kind: 'glossary-box',
          payload: {
            entries: [
              { vocabId: 'u1-g-name', term: '이름', srsEligible: true },
              { vocabId: 'u1-g-nat', term: '국적', srsEligible: true },
              { vocabId: 'u1-g-job', term: '직업', srsEligible: true },
              { vocabId: 'u1-g-uni', term: '대학교', srsEligible: true },
              { vocabId: 'u1-g-kor', term: '한국어', srsEligible: true },
              { vocabId: 'u1-g-greet', term: '인사', srsEligible: true },
            ],
          },
        },
      ],
    },
    {
      pageId: 'u1-p10-hard-diagram',
      pageOrder: 10,
      pageLabel: 'Mẫu khó · Sơ đồ',
      side: 'right',
      pageKind: 'hard-sample-diagram',
      blocks: [
        {
          blockId: 'u1-b33-hhead',
          kind: 'section-heading',
          payload: { title: 'Mẫu kiểm chứng trang khó', subtitle: 'Sơ đồ tương tác & Bảng ma trận', level: 2 },
        },
        {
          blockId: 'u1-b34-diagram',
          kind: 'labeled-diagram',
          payload: {
            assetId: 'pilot-u1-campus-map',
            alt: 'Sơ đồ khuôn viên trường đại học gồm thư viện, giảng đường và căn tin',
            hotspots: [
              { itemId: 'u1-hs-1', label: '도서관 (Thư viện)', x: 25, y: 35, vocabId: 'u1-g-uni' },
              { itemId: 'u1-hs-2', label: '교실 (Phòng học)', x: 65, y: 40 },
              { itemId: 'u1-hs-3', label: '식당 (Nhà ăn)', x: 45, y: 78 },
            ],
          },
        },
        {
          blockId: 'u1-b35-matrix',
          kind: 'cue-table',
          payload: {
            caption: 'Bảng ghép âm tiết Hangeul (mẫu kiểm chứng bảng dày ngoài Bài 1)',
            headers: ['Phụ âm \\ Nguyên âm', 'ㅏ', 'ㅓ', 'ㅗ', 'ㅜ', 'ㅡ', 'ㅣ'],
            rows: [
              { lineId: 'u1-l-m1', cells: ['ㄱ', '가', '거', '고', '구', '그', '기'] },
              { lineId: 'u1-l-m2', cells: ['ㄴ', '나', '너', '노', '누', '느', '니'] },
              { lineId: 'u1-l-m3', cells: ['ㄷ', '다', '더', '도', '두', '드', '디'] },
            ],
          },
        },
      ],
    },
  ],
}

export const KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI: Readonly<Record<string, string>> = {
  'vocab:u1-v-kr': 'Hàn Quốc',
  'vocab:u1-v-vn': 'Việt Nam',
  'vocab:u1-v-jp': 'Nhật Bản',
  'vocab:u1-v-us': 'Mỹ',
  'vocab:u1-v-stu': 'Học sinh',
  'vocab:u1-v-off': 'Nhân viên công ty',
  'vocab:u1-v-tea': 'Giáo viên',
  'vocab:u1-v-doc': 'Bác sĩ',
  'vocab:u1-g-name': 'Tên',
  'vocab:u1-g-nat': 'Quốc tịch',
  'vocab:u1-g-job': 'Nghề nghiệp',
  'vocab:u1-g-uni': 'Trường đại học',
  'vocab:u1-g-kor': 'Tiếng Hàn',
  'vocab:u1-g-greet': 'Lời chào',
  'line:u1-l-g1': 'Tôi là Minji.',
  'line:u1-l-g2': 'Tôi là người Việt Nam.',
  'line:u1-l-g3': 'Tôi là sinh viên đại học.',
  'line:u1-l-g4': 'Tên tôi là Ha Rin.',
  'line:u1-l-g5': 'Anh Minsu là nhân viên công ty phải không?',
  'line:u1-l-ex1': 'Xin chào? Tên tôi là Ha Rin.',
  'line:u1-l-ex2': 'Rất vui được gặp bạn. Tôi là Jihoon, người Hàn Quốc.',
  'line:u1-l-d1': 'Xin chào? Tôi là Ha Rin.',
  'line:u1-l-d2': 'Rất vui được gặp bạn. Tôi là giáo viên tiếng Hàn.',
  'line:u1-l-r1': 'Xin chào? Tên tôi là Kim Seoyeon. Tôi là người Hàn Quốc và là nhân viên công ty.',
  'line:u1-l-r2': 'Xin chào? Tôi là Nguyễn An. Tôi là người Việt Nam và là sinh viên đại học.',
}

export { BOOK3_ARTIFACT_PAGE, BOOK3_ARTIFACT_TRANSLATIONS_VI } from './korean-general-book3-artifacts.ts'
export { BOOK456_SCHEMA_A_PAGE, BOOK456_SCHEMA_A_TRANSLATIONS_VI } from './korean-general-book456-schema-a.ts'
export { BOOK456_SCHEMA_B_PAGE, BOOK456_SCHEMA_B_TRANSLATIONS_VI } from './korean-general-book456-schema-b.ts'
export { BOOK456_ARTIFACT_PAGE, BOOK456_ARTIFACT_TRANSLATIONS_VI } from './korean-general-book456-artifacts.ts'
export { TOPIK_RECIPE_SAMPLE_DOCUMENT, TOPIK_RECIPE_SAMPLE_TRANSLATIONS_VI } from './topik-recipe-sample.ts'
export { TOPIK_RECIPE_SHOWCASE_DOCUMENT, TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI } from './topik-recipe-showcase.ts'
