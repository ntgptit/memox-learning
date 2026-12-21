// Fake answers of the server RPCs behind the story pages of the admin site (M24 24.2n: SCR-A-STORIES, SCR-A-STORY, SCR-A-STORY-CHAPTER,
// SCR-A-STORY-COMMENTS), merged into the admin fixture (`verify:screen --rpc admin`). Data only, in the shape of features/stories/data. A long title,
// every status, a learnable story with linked decks. No number here is a rule of the app.

export const STORY_ID = '00000000-0000-4000-8000-0000000b5001'
const STORY_TITLES = [
  ['강릉행 기차표', 'published', true, 6, 5],
  ['Chuyến tàu cuối cùng về Gangneung trong đêm mưa tháng Mười một', 'draft', true, 2, 0],
  ['Quán cà phê góc phố', 'published', false, 4, 4],
  ['Bà ngoại và chiếc radio cũ', 'hidden', false, 3, 3],
]
const STORIES = STORY_TITLES.map(([title, status, learnable, chapters, published], index) => ({
  id: index === 0 ? STORY_ID : `00000000-0000-4000-8000-0000000b500${index + 1}`,
  title,
  status,
  is_learnable: learnable,
  is_completed: index === 2,
  text_language_id: 3,
  cover_asset_id: null,
  // The picture chosen from the default set (ADR 0009): one story with a key, the rest on the default of their id.
  illustration_key: index === 1 ? 12 : null,
  updated_at: `2026-12-0${9 - index}T03:00:00Z`,
  chapter_count: chapters,
  published_chapter_count: published,
}))

const CHAPTERS = ['Vé tàu', 'Ga Cheongnyangni', 'Người ngồi bên cửa sổ', 'Đường hầm', 'Biển mùa đông', 'Trở về'].map((title, index) => ({
  id: `00000000-0000-4000-8000-0000000b6${String(index + 1).padStart(3, '0')}`,
  position: index + 1,
  title,
  status: index < 5 ? 'published' : 'draft',
  first_published_at: index < 5 ? '2026-11-20T03:00:00Z' : null,
  word_count: [412, 538, 390, 466, 501, 120][index],
  updated_at: `2026-12-0${index + 1}T03:00:00Z`,
}))

const storyOf = (id, empty) => {
  const row = STORIES.find((story) => story.id === id) ?? STORIES[0]
  return {
    story: {
      id: row.id, title: row.title, description: empty ? '' : 'Một chuyến tàu đêm từ Seoul về Gangneung, kể bằng tiếng Hàn sơ cấp.', cover_asset_id: null, illustration_key: empty ? null : 21, text_language_id: 3, translation_language_ids: [2],
      level_tag_id: null, is_learnable: row.is_learnable, is_completed: row.is_completed, status: empty ? 'draft' : row.status, first_published_at: empty ? null : '2026-11-20T03:00:00Z', tag_ids: [],
    },
    chapters: empty ? [] : CHAPTERS,
    decks: empty ? [] : [{ id: 'deck-1', name: 'TOPIK I: 800 từ thường gặp', card_count: 186 }],
    deck_options: [{ id: 'deck-1', name: 'TOPIK I: 800 từ thường gặp', card_count: 186 }, { id: 'deck-2', name: 'Giao tiếp ở sân bay', card_count: 40 }],
  }
}

// The reported comments of SCR-A-STORY-COMMENTS: one hidden on its own by many reports with a note, a writer banned for good, a deleted account,
// a long comment.
const REPORTS = [
  { body: 'Đoạn này tiết lộ kết truyện luôn rồi, ai chưa đọc thì đừng mở bình luận!', status: 'auto_hidden', author_name: 'Trần Minh', author_banned_until: null, report_count: 5, reasons: { spoiler: 4, other: 1 }, notes: ['Tiết lộ chương cuối'] },
  { body: 'Truyện dở tệ, người viết không biết gì về tiếng Hàn cả.', status: 'visible', author_name: 'Phạm Quốc Tuấn Anh Nguyễn Hoàng', author_banned_until: 'infinity', report_count: 2, reasons: { abuse: 2 }, notes: [] },
  { body: 'Mua khoá học TOPIK giá rẻ tại trang của mình nhé, inbox để được giảm 50%.', status: 'visible', author_id: null, author_name: null, author_banned_until: null, report_count: 1, reasons: { spam: 1 }, notes: [] },
].map((row, index) => ({
  id: `00000000-0000-4000-8000-0000000b7${String(index + 1).padStart(3, '0')}`, paragraph_id: 'p1', created_at: `2026-12-0${7 - index}T08:00:00Z`, story_id: STORY_ID, story_title: STORIES[0].title,
  chapter_id: CHAPTERS[2].id, chapter_position: 3, chapter_title: CHAPTERS[2].title, author_id: `00000000-0000-4000-8000-0000000a000${index + 2}`, last_reported_at: `2026-12-0${8 - index}T09:00:00Z`, ...row,
}))

// The chapter of SCR-A-STORY-CHAPTER (chapter 3 of the learnable story): a heading, two paragraphs with bold, translations and marked words (one
// waiting for review), a deck match, a quote, a divider and an image. Empty: the same chapter without blocks.
const PARAGRAPH = '창밖으로 눈이 내리기 시작했다. 옆자리 할머니가 귤 하나를 건네주었다.'
const BLOCKS = [
  { id: 'blk-1', kind: 'heading', text: '창가 자리', marks: [], translations: { 2: 'Chỗ cạnh cửa sổ' } },
  {
    id: 'blk-2', kind: 'text', text: PARAGRAPH, marks: [{ type: 'bold', start: 5, length: 1 }], translations: { 2: 'Tuyết bắt đầu rơi ngoài cửa sổ. Bà cụ ngồi bên đưa cho tôi một quả quýt.' },
    terms: [
      { id: 'term-1', start: 5, length: 1, meanings: { 2: 'tuyết' }, transcription: 'nun', part_of_speech_id: null, lemma: null, note: null, needs_review: false },
      { id: 'term-2', start: 27, length: 1, meanings: { 2: 'quả quýt' }, transcription: 'gyul', part_of_speech_id: null, lemma: null, note: null, needs_review: true },
    ],
    deck_terms: [{ id: 'match-1', start: 22, length: 3, meanings: { 2: 'bà' }, transcription: 'halmeoni', is_disabled: false }],
  },
  { id: 'blk-3', kind: 'quote', text: '"추우면 이거 먹어요."', marks: [{ type: 'italic', start: 1, length: 4 }], translations: { 2: '"Lạnh thì ăn cái này đi."' } },
  { id: 'blk-4', kind: 'divider', text: null, marks: null },
  { id: 'blk-5', kind: 'image', text: null, marks: null, asset_id: '00000000-0000-4000-8000-0000000f0002', caption: 'Ga Gangneung lúc nửa đêm' },
].map((row) => ({ asset_id: null, caption: null, ...row }))
const chapterOf = (id, empty) => {
  const chapter = CHAPTERS.find((row) => row.id === id) ?? CHAPTERS[2]
  return { chapter: { ...chapter, status: 'draft', first_published_at: null, story_id: STORY_ID }, is_learnable: true, translation_languages: [{ id: 2, code: 'vi', name: 'Tiếng Việt' }], blocks: empty ? [] : BLOCKS }
}

export const STORY_ANSWERS = {
  fc_stories_get_chapter_editor: (body) => chapterOf(body.p_id, false),
  fc_stories_list_comment_reports: () => REPORTS,
  fc_stories_list_stories_editor: (body) => ({ total: STORIES.length, items: STORIES.slice(body.p_offset ?? 0, (body.p_offset ?? 0) + (body.p_limit ?? 20)) }),
  fc_stories_get_story_editor: (body) => storyOf(body.p_id, false),
}

/** The empty state: no story in the list, a story without chapters or decks on its page. */
export const STORY_EMPTY = {
  fc_stories_get_chapter_editor: (body) => chapterOf(body.p_id, true),
  fc_stories_list_comment_reports: () => [],
  fc_stories_list_stories_editor: () => ({ total: 0, items: [] }),
  fc_stories_get_story_editor: (body) => storyOf(body.p_id, true),
}
