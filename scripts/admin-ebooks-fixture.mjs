// Fake answers of the Supabase tables behind the Admin Ebook Studio pages
// (SCR-A-EBOOKS, SCR-A-EBOOK-DETAIL, SCR-A-EBOOK-CHAPTER, SCR-A-EBOOK-AUDIO),
// merged into the admin fixture (`verify:screen --rpc admin`).
// The source document_json is strictly pure Korean (zero Vietnamese diacritics)
// so client-side validation passes cleanly in the `data` state.

export const ADMIN_EBOOK_SERIES_ID = '00000000-0000-4000-8000-0000000eb001'
export const ADMIN_EBOOK_ID = '00000000-0000-4000-8000-0000000eb101'
export const ADMIN_EBOOK_2_ID = '00000000-0000-4000-8000-0000000eb102'
export const ADMIN_EBOOK_CHAPTER_ID = '00000000-0000-4000-8000-0000000eb201'
export const ADMIN_EBOOK_CHAPTER_2_ID = '00000000-0000-4000-8000-0000000eb202'
export const ADMIN_EBOOK_2_CHAPTER_ID = '00000000-0000-4000-8000-0000000eb203'
export const ADMIN_EBOOK_2_CHAPTER_2_ID = '00000000-0000-4000-8000-0000000eb204'
export const ADMIN_EBOOK_2_REVISION_ID = '00000000-0000-4000-8000-0000000eb302'
export const ADMIN_EBOOK_REVISION_ID = '00000000-0000-4000-8000-0000000eb301'

const STAMP = '2026-12-10T03:00:00Z'

const PURE_KOREAN_DOC = {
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
          payload: { badge: '01', title: '소개', subtitle: '인사와 자기소개', level: 1 },
        },
        {
          blockId: 'u1-b02-vgrid',
          kind: 'vocab-grid',
          payload: {
            columns: 2,
            entries: [
              {
                vocabId: 'u1-v-kr',
                term: '한국',
                romanization: 'hanguk',
                audioCue: { cueId: 'u1-c-v1', trackKey: 'cd1-track-01', label: 'CD1 Track 01', startMs: 0, endMs: 900 },
                srsEligible: true,
              },
              {
                vocabId: 'u1-v-vn',
                term: '베트남',
                romanization: 'beteunam',
                audioCue: { cueId: 'u1-c-v2', trackKey: 'cd1-track-01', label: 'CD1 Track 01', startMs: 1000, endMs: 2000 },
                srsEligible: true,
              },
              { vocabId: 'u1-v-stu', term: '학생', romanization: 'haksaeng', srsEligible: true },
              { vocabId: 'u1-v-off', term: '회사원', romanization: 'hoesawon', srsEligible: true },
            ],
          },
        },
      ],
    },
    {
      pageId: 'u1-p02-practice',
      pageOrder: 2,
      pageLabel: '32',
      side: 'left',
      pageKind: 'reading-page',
      blocks: [
        {
          blockId: 'u1-b03-rchoice',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: '알맞은 것을 고르십시오.',
            audioCue: { cueId: 'u1-c-ex1', trackKey: 'cd1-track-02', label: 'CD1 Track 02' },
            items: [
              {
                itemId: 'u1-rc-1',
                prompt: '김서연 씨는 한국 사람입니다.',
                options: [
                  { optionId: 'u1-rco-1o', label: 'O' },
                  { optionId: 'u1-rco-1x', label: 'X' },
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

const DRAFT_TRANSLATIONS = {
  vi: {
    'vocab:u1-v-kr': 'Hàn Quốc',
    'vocab:u1-v-vn': 'Việt Nam',
    'vocab:u1-v-stu': 'Học sinh, sinh viên',
    'vocab:u1-v-off': 'Nhân viên văn phòng',
  },
  en: {
    'vocab:u1-v-kr': 'South Korea',
    'vocab:u1-v-vn': 'Vietnam',
    'vocab:u1-v-stu': 'Student',
    'vocab:u1-v-off': 'Office worker',
  },
}

const SERIES = [
  {
    id: ADMIN_EBOOK_SERIES_ID,
    slug: 'korean-general',
    title: 'Tiếng Hàn tổng hợp',
    description: 'Giáo trình tiếng Hàn tích hợp bài tập tương tác và ôn từ vựng ngoại tuyến.',
    language_id: 3,
    cover_media_id: null,
    status: 'published',
    sort_order: 1,
    updated_at: STAMP,
  },
]

const BOOKS = [
  {
    id: ADMIN_EBOOK_ID,
    series_id: ADMIN_EBOOK_SERIES_ID,
    slug: 'korean-general-1',
    title: 'Tiếng Hàn tổng hợp · Sơ cấp 1',
    level: 'Sơ cấp 1',
    template_key: 'korean-general/book-1',
    fidelity_tier: 'crafted',
    source_language_id: 3,
    cover_media_id: null,
    access_mode: 'public_authenticated',
    status: 'published',
    updated_at: STAMP,
  },
  {
    id: ADMIN_EBOOK_2_ID,
    series_id: ADMIN_EBOOK_SERIES_ID,
    slug: 'korean-general-2',
    title: 'Tiếng Hàn tổng hợp · Sơ cấp 2',
    level: 'Sơ cấp 2',
    template_key: 'korean-general/book-2',
    fidelity_tier: 'crafted',
    source_language_id: 3,
    cover_media_id: null,
    access_mode: 'class_assigned',
    status: 'draft',
    updated_at: STAMP,
  },
]

const TRANSLATION_LANGUAGES = [
  { ebook_id: ADMIN_EBOOK_ID, language_id: 2, status: 'published', position: 1 },
  { ebook_id: ADMIN_EBOOK_ID, language_id: 1, status: 'draft', position: 2 },
  // Book 2 is a draft that is ready to publish, with one chapter and one audio file still missing (ST-A-EBOOK-DETAIL-PUBLISH-CONFIRM).
  { ebook_id: ADMIN_EBOOK_2_ID, language_id: 2, status: 'published', position: 1 },
]

const CHAPTERS = [
  {
    id: ADMIN_EBOOK_CHAPTER_ID,
    ebook_id: ADMIN_EBOOK_ID,
    chapter_number: 1,
    title: '제1과 소개',
    page_label_range: '31–50',
    status: 'published',
    published_revision_id: ADMIN_EBOOK_REVISION_ID,
    updated_at: STAMP,
  },
  {
    id: ADMIN_EBOOK_CHAPTER_2_ID,
    ebook_id: ADMIN_EBOOK_ID,
    chapter_number: 2,
    title: '제2과 학교',
    page_label_range: '51–70',
    status: 'draft',
    published_revision_id: null,
    updated_at: STAMP,
  },
  {
    id: ADMIN_EBOOK_2_CHAPTER_ID,
    ebook_id: ADMIN_EBOOK_2_ID,
    chapter_number: 1,
    title: '제1과 만남',
    page_label_range: '11–28',
    status: 'published',
    published_revision_id: ADMIN_EBOOK_2_REVISION_ID,
    updated_at: STAMP,
  },
  {
    id: ADMIN_EBOOK_2_CHAPTER_2_ID,
    ebook_id: ADMIN_EBOOK_2_ID,
    chapter_number: 2,
    title: '제2과 약속',
    page_label_range: '29–46',
    status: 'draft',
    published_revision_id: null,
    updated_at: STAMP,
  },
]

const DRAFTS = [
  {
    chapter_id: ADMIN_EBOOK_CHAPTER_ID,
    schema_version: 1,
    min_template_version: '1.0.0',
    document_json: PURE_KOREAN_DOC,
    draft_translations_json: DRAFT_TRANSLATIONS,
    media_asset_ids: [],
    candidate_hash: 'fixture-hash-unit1',
    updated_at: STAMP,
  },
]

const REVISIONS = [
  {
    id: ADMIN_EBOOK_REVISION_ID,
    chapter_id: ADMIN_EBOOK_CHAPTER_ID,
    ebook_id: ADMIN_EBOOK_ID,
    revision_number: 1,
    template_key: 'korean-general/book-1',
    schema_version: 1,
    min_template_version: '1.0.0',
    document_json: PURE_KOREAN_DOC,
    media_asset_ids: [],
    content_hash: 'fixture-hash-unit1',
    published_at: STAMP,
  },
  {
    id: ADMIN_EBOOK_2_REVISION_ID,
    chapter_id: ADMIN_EBOOK_2_CHAPTER_ID,
    ebook_id: ADMIN_EBOOK_2_ID,
    revision_number: 1,
    template_key: 'korean-general/book-2',
    schema_version: 1,
    min_template_version: '1.0.0',
    document_json: PURE_KOREAN_DOC,
    media_asset_ids: [],
    content_hash: 'fixture-hash-book2-unit1',
    published_at: STAMP,
  },
]

const TRANSLATION_REVISIONS = [
  { revision_id: ADMIN_EBOOK_REVISION_ID, chapter_id: ADMIN_EBOOK_CHAPTER_ID, language_id: 2, translations_json: DRAFT_TRANSLATIONS.vi },
  { revision_id: ADMIN_EBOOK_REVISION_ID, chapter_id: ADMIN_EBOOK_CHAPTER_ID, language_id: 1, translations_json: DRAFT_TRANSLATIONS.en },
]

const AUDIO_TRACKS = [
  {
    id: `${ADMIN_EBOOK_ID}:cd1-track-01`,
    ebook_id: ADMIN_EBOOK_ID,
    chapter_id: ADMIN_EBOOK_CHAPTER_ID,
    track_key: 'cd1-track-01',
    label: 'CD1 Track 01 · Từ vựng Bài 1',
    media_asset_id: '00000000-0000-4000-8000-0000000f0001',
    duration_ms: 48000,
    status: 'published',
    updated_at: STAMP,
  },
  {
    id: `${ADMIN_EBOOK_ID}:cd1-track-02`,
    ebook_id: ADMIN_EBOOK_ID,
    chapter_id: ADMIN_EBOOK_CHAPTER_ID,
    track_key: 'cd1-track-02',
    label: 'CD1 Track 02 · Luyện nghe Bài 1',
    media_asset_id: null,
    duration_ms: null,
    status: 'pending',
    updated_at: STAMP,
  },
  {
    id: `${ADMIN_EBOOK_2_ID}:cd1-track-01`,
    ebook_id: ADMIN_EBOOK_2_ID,
    chapter_id: ADMIN_EBOOK_2_CHAPTER_ID,
    track_key: 'cd1-track-01',
    label: 'CD1 Track 01',
    media_asset_id: null,
    duration_ms: null,
    status: 'pending',
    updated_at: STAMP,
  },
]

export const EBOOK_ANSWERS = {
  'table:ebook_series': () => SERIES,
  'table:ebooks': () => BOOKS,
  'table:ebook_translation_languages': () => TRANSLATION_LANGUAGES,
  'table:ebook_chapters': () => CHAPTERS,
  'table:ebook_chapter_drafts': () => DRAFTS,
  'table:ebook_chapter_revisions': () => REVISIONS,
  'table:ebook_chapter_translation_revisions': () => TRANSLATION_REVISIONS,
  'table:ebook_audio_tracks': () => AUDIO_TRACKS,
  'table:media_assets': () => [],
}

export const EBOOK_EMPTY = {
  'table:ebook_series': () => [],
  'table:ebooks': () => [],
  'table:ebook_translation_languages': () => [],
  'table:ebook_chapters': () => [],
  'table:ebook_chapter_drafts': () => [],
  'table:ebook_chapter_revisions': () => [],
  'table:ebook_chapter_translation_revisions': () => [],
  'table:ebook_audio_tracks': () => [],
  'table:media_assets': () => [],
}
