const USER_ID = '00000000-0000-4000-8000-000000000001'

export const EBOOK_SERIES_ID = '00000000-0000-4000-8000-0000000eb001'
export const EBOOK_1_ID = '00000000-0000-4000-8000-0000000eb101'
export const EBOOK_2_ID = '00000000-0000-4000-8000-0000000eb102'
export const EBOOK_CHAPTER_1_ID = '00000000-0000-4000-8000-0000000eb201'
export const EBOOK_CHAPTER_2_ID = '00000000-0000-4000-8000-0000000eb202'
export const EBOOK_REVISION_1_ID = '00000000-0000-4000-8000-0000000eb301'

const SEED_UNIT1_DOCUMENT = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  direction: 'ltr',
  pages: [
    {
      pageId: 'u1-p01-opener',
      pageOrder: 1,
      pageLabel: '31',
      side: 'right',
      pageKind: 'chapter-opener',
      blocks: [
        {
          blockId: 'u1-b01-head',
          region: 'header',
          kind: 'section-heading',
          payload: { badge: '01', title: '소개', subtitle: 'GIỚI THIỆU', level: 1 },
        },
        {
          blockId: 'u1-b02-goals',
          region: 'footer',
          kind: 'page-note',
          payload: {
            tone: 'info',
            title: 'MỤC TIÊU BÀI HỌC',
            body: 'Chào hỏi, tự giới thiệu tên, quốc tịch và nghề nghiệp bằng đuôi câu 입니다 và trợ từ 은/는.',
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
        { blockId: 'u1-b03-vhead', kind: 'section-heading', payload: { title: '기본 어휘', subtitle: 'Từ vựng cơ bản', level: 2 } },
        {
          blockId: 'u1-b04-vgrid',
          kind: 'vocab-grid',
          payload: {
            columns: 2,
            entries: [
              { vocabId: 'u1-v-kr', term: '한국', romanization: 'hanguk', audioCue: { cueId: 'u1-c-v1', trackKey: 'track-01', startMs: 0, endMs: 900 }, srsEligible: true },
              { vocabId: 'u1-v-vn', term: '베트남', romanization: 'beteunam', audioCue: { cueId: 'u1-c-v2', trackKey: 'track-01', startMs: 1000, endMs: 2000 }, srsEligible: true },
              { vocabId: 'u1-v-stu', term: '학생', romanization: 'haksaeng', srsEligible: true },
              { vocabId: 'u1-v-off', term: '회사원', romanization: 'hoesawon', srsEligible: true },
            ],
          },
        },
        {
          blockId: 'u1-b05-grammar',
          kind: 'grammar-box',
          payload: {
            title: '• 입니다 (là...)',
            pattern: 'Danh từ + 입니다',
            explanation: 'Đuôi câu trần thuật trang trọng gắn sau danh từ để giới thiệu tên, quốc tịch hoặc nghề nghiệp.',
            examples: [
              { lineId: 'u1-l-g1', text: '저는 민지입니다.' },
              { lineId: 'u1-l-g2', text: '베트남 사람입니다.' },
            ],
          },
        },
      ],
    },
    {
      pageId: 'u1-p03-practice',
      pageOrder: 3,
      pageLabel: 'Bài 01 · 43',
      side: 'right',
      pageKind: 'reading-page',
      blocks: [
        { blockId: 'u1-b06-rhead', kind: 'section-heading', payload: { badge: '2', title: '읽어 봅시다', subtitle: 'Luyện đọc', level: 2 } },
        {
          blockId: 'u1-b07-rpass',
          kind: 'reading-passage',
          payload: {
            title: 'Giới thiệu thành viên câu lạc bộ',
            paragraphs: [
              { lineId: 'u1-l-r1', text: '안녕하세요? 제 이름은 김서연입니다. 한국 사람입니다.' },
              { lineId: 'u1-l-r2', text: '저는 응우옌 안입니다. 베트남 사람입니다. 학생입니다.' },
            ],
          },
        },
        {
          blockId: 'u1-b08-rchoice',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: '1. Đánh dấu O (Đúng) hoặc X (Sai).',
            items: [
              {
                itemId: 'u1-rc-1',
                prompt: '김서연 씨는 한국 사람입니다.',
                options: [
                  { optionId: 'u1-rco-1o', label: 'O (Đúng)' },
                  { optionId: 'u1-rco-1x', label: 'X (Sai)' },
                ],
                correctOptionIds: ['u1-rco-1o'],
              },
            ],
          },
        },
      ],
    },
  ],
}

const SEED_TRANSLATIONS_VI = {
  'vocab:u1-v-kr': 'Hàn Quốc',
  'vocab:u1-v-vn': 'Việt Nam',
  'vocab:u1-v-stu': 'Học sinh, sinh viên',
  'vocab:u1-v-off': 'Nhân viên văn phòng',
  'line:u1-l-g1': 'Tôi là Minji.',
  'line:u1-l-g2': 'Tôi là người Việt Nam.',
  'line:u1-l-r1': 'Xin chào? Tên tôi là Kim Seoyeon. Tôi là người Hàn Quốc.',
  'line:u1-l-r2': 'Tôi là Nguyễn An. Tôi là người Việt Nam. Tôi là sinh viên.',
}

const SEED_TRANSLATIONS_EN = {
  'vocab:u1-v-kr': 'South Korea',
  'vocab:u1-v-vn': 'Vietnam',
  'vocab:u1-v-stu': 'Student',
  'vocab:u1-v-off': 'Office worker',
  'line:u1-l-g1': 'I am Minji.',
  'line:u1-l-g2': 'I am Vietnamese.',
  'line:u1-l-r1': 'Hello? My name is Kim Seoyeon. I am Korean.',
  'line:u1-l-r2': 'I am Nguyen An. I am Vietnamese. I am a student.',
}

export function ebooksSeed() {
  const stamp = '2026-12-10T00:00:00.000Z'
  return [
    [
      "INSERT INTO languages (id, code, name, native_name, text_direction) VALUES ('1','en','English','English','ltr'),('2','vi','Vietnamese','Tiếng Việt','ltr'),('5','ko','Korean','한국어','ltr')",
      [],
    ],
    [
      'INSERT INTO ebook_series (id, slug, title, description, language_id, cover_media_id, sort_order, updated_at) VALUES (?, ?, ?, ?, 5, NULL, 1, ?)',
      [EBOOK_SERIES_ID, 'korean-general', 'Tiếng Hàn tổng hợp', 'Giáo trình sơ cấp tích hợp bài tập tương tác và ôn từ vựng ngoại tuyến.', stamp],
    ],
    [
      'INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id, access_mode, published_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 5, NULL, ?, ?, ?)',
      [EBOOK_1_ID, EBOOK_SERIES_ID, 'korean-general-1', 'Tiếng Hàn tổng hợp · Sơ cấp 1', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 'public_authenticated', stamp, stamp],
    ],
    [
      'INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id, access_mode, published_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 5, NULL, ?, ?, ?)',
      [EBOOK_2_ID, EBOOK_SERIES_ID, 'korean-general-2', 'Tiếng Hàn tổng hợp · Sơ cấp 2', 'Sơ cấp 2', 'korean-general/book-2', 'crafted_page', 'public_authenticated', stamp, stamp],
    ],
    [
      'INSERT INTO ebook_translation_languages (id, ebook_id, language_id, position, updated_at) VALUES (?, ?, 2, 1, ?), (?, ?, 1, 2, ?)',
      [`${EBOOK_1_ID}:2`, EBOOK_1_ID, stamp, `${EBOOK_1_ID}:1`, EBOOK_1_ID, stamp],
    ],
    [
      'INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, estimated_size_bytes, published_at, updated_at) VALUES (?, ?, 1, ?, ?, ?, 42000, ?, ?)',
      [EBOOK_CHAPTER_1_ID, EBOOK_1_ID, 'Bài 1: Giới thiệu (소개)', '31–50', EBOOK_REVISION_1_ID, stamp, stamp],
    ],
    [
      'INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, estimated_size_bytes, published_at, updated_at) VALUES (?, ?, 2, ?, ?, NULL, 38000, ?, ?)',
      [EBOOK_CHAPTER_2_ID, EBOOK_1_ID, 'Bài 2: Trường học (학교)', '51–70', stamp, stamp],
    ],
    [
      'INSERT INTO ebook_chapter_revisions (id, chapter_id, ebook_id, revision_number, template_key, schema_version, min_template_version, document_json, media_asset_ids, content_hash, published_at) VALUES (?, ?, ?, 1, ?, 1, ?, ?, ?, ?, ?)',
      [EBOOK_REVISION_1_ID, EBOOK_CHAPTER_1_ID, EBOOK_1_ID, 'korean-general/book-1', '1.0.0', JSON.stringify(SEED_UNIT1_DOCUMENT), '[]', 'seed-hash-1', stamp],
    ],
    [
      'INSERT INTO ebook_chapter_translation_revisions (id, revision_id, chapter_id, ebook_id, language_id, translations_json, published_at) VALUES (?, ?, ?, ?, 2, ?, ?)',
      ['00000000-0000-4000-8000-0000000eb401', EBOOK_REVISION_1_ID, EBOOK_CHAPTER_1_ID, EBOOK_1_ID, JSON.stringify(SEED_TRANSLATIONS_VI), stamp],
    ],
    [
      'INSERT INTO ebook_chapter_translation_revisions (id, revision_id, chapter_id, ebook_id, language_id, translations_json, published_at) VALUES (?, ?, ?, ?, 1, ?, ?)',
      ['00000000-0000-4000-8000-0000000eb402', EBOOK_REVISION_1_ID, EBOOK_CHAPTER_1_ID, EBOOK_1_ID, JSON.stringify(SEED_TRANSLATIONS_EN), stamp],
    ],
    [
      'INSERT INTO ebook_audio_tracks (id, ebook_id, chapter_id, track_key, label, media_asset_id, duration_ms, status, updated_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?)',
      ['00000000-0000-4000-8000-0000000eb501', EBOOK_1_ID, EBOOK_CHAPTER_1_ID, 'track-01', 'Track 01', 'pending', stamp],
    ],
    [
      'INSERT INTO user_ebook_library (id, user_id, ebook_id, added_at, deleted_at, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
      [`${USER_ID}:${EBOOK_1_ID}`, USER_ID, EBOOK_1_ID, stamp, stamp, stamp],
    ],
    [
      'INSERT INTO user_ebook_book_progress (id, user_id, ebook_id, chapter_id, page_id, block_id, read_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [`${USER_ID}:${EBOOK_1_ID}`, USER_ID, EBOOK_1_ID, EBOOK_CHAPTER_1_ID, 'u1-p02-vocab', 'u1-b04-vgrid', stamp, stamp, stamp],
    ],
    [
      'INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 2, 40, ?, ?, ?)',
      [`${USER_ID}:${EBOOK_CHAPTER_1_ID}`, USER_ID, EBOOK_1_ID, EBOOK_CHAPTER_1_ID, EBOOK_REVISION_1_ID, 'u1-p02-vocab', 'u1-b04-vgrid', stamp, stamp, stamp],
    ],
  ]
}
