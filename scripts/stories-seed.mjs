// The `stories` seed of verify-screen and of the SP suite (docs/process/ui-exemplars/client/tools/sp, case s31–s33; M24 24.2g): the stories area as the
// concept S31–S33 draws it, for the signed-in e2e person.
const USER_ID = '00000000-0000-4000-8000-000000000001'
const id = (prefix, n) => `00000000-0000-4000-8000-${prefix}${String(n).padStart(12 - prefix.length, '0')}`
// `stories`: the stories area as S31–S33 draw it (M24 24.2g). Eight Korean stories; six in the library; 강릉행 기차표 read to chapter 3 (35 %),
// 세 번째 문 at chapter 6, 노란 우산 read to the end. Chapter 3 of 강릉행 기차표 has the concept's four paragraphs, their translations and marked words.
// A paragraph's body is the stored JSON { text, marks } (story-blocks.ts parseBody). The catalogue is newest first, so Khám phá opens with 할머니의 찻집, 아침 시장, 인턴 일기, 도서관의 비밀, 서울에 온 첫날 as in S31.
export const storyId = (n) => `00000000-0000-4000-8000-0000000005${String(n).padStart(2, '0')}`
export const TRAIN_CHAPTER_3 = `${storyId(1)}:3`

const TRAIN_PARAGRAPHS = [
  ['봄방학 첫날, 할머니가 기차표 두 장을 내밀었습니다. 표에는 강릉이라고 쓰여 있었습니다.', 'Ngày đầu kỳ nghỉ xuân, bà đưa ra hai tấm vé tàu. Trên vé ghi chữ Gangneung.',
    [['기차표', 'vé tàu', 'gi-cha-pyo'], ['강릉', 'Gangneung', 'gang-neung']]],
  ['지민은 할머니와 함께 기차를 탔습니다. 할머니는 창밖을 보며 오래된 이야기를 시작했습니다.', 'Jimin lên tàu cùng bà. Bà nhìn ra ngoài cửa sổ và bắt đầu kể một câu chuyện cũ.',
    [['기차', 'tàu hoả', 'gi-cha'], ['창밖', 'ngoài cửa sổ', 'chang-bak']]],
  ['“이 길을 처음 걸었을 때, 나도 너처럼 열일곱 살이었단다.”', '“Lần đầu bà đi trên con đường này, bà cũng mười bảy tuổi như cháu.”', []],
  ['지민은 할머니의 손을 꼭 잡았습니다. 따뜻했습니다.', 'Jimin nắm chặt tay bà. Bàn tay thật ấm.', [['따뜻했습니다', 'ấm áp', 'tta-tteu-tae-sseum-ni-da']]],
]

export function storiesSeed() {
  const stamp = '2026-11-01T00:00:00.000Z'
  const s = [["INSERT INTO languages (id, code, name, text_direction) VALUES ('2','vi','Vietnamese','ltr'),('3','ko','Korean','ltr')", []]]
  const levels = ['Sơ cấp 1', 'Sơ cấp 2', 'Trung cấp 1', 'Trung cấp 2']
  levels.forEach((name, i) => s.push(["INSERT INTO content_tags (id, kind, slug, name, sort_order) VALUES (?, 'level', ?, ?, ?)", [id('71', i + 1), `level-${i + 1}`, name, i + 1]]))
  s.push(["INSERT INTO content_tags (id, kind, slug, name, sort_order) VALUES (?, 'genre', 'daily', 'Đời thường', 1)", [id('72', 1)]])
  s.push(["INSERT INTO parts_of_speech (id, code, abbreviation) VALUES ('1', 'noun', 'danh từ')", []])
  // [n, title, level (1–4), chapters, published day of November, in library, description]
  const stories = [
    [1, '강릉행 기차표', 2, 12, 1, true, 'Jimin theo bà đi tàu về Gangneung. Trên đường, bà kể lại mùa xuân năm mười bảy tuổi và một lời hẹn chưa thực hiện.'],
    [2, '세 번째 문', 4, 20, 2, true, ''],
    [3, '노란 우산', 1, 6, 3, true, ''],
    [4, '서울에 온 첫날', 1, 6, 4, true, ''],
    [5, '도서관의 비밀', 3, 14, 5, false, ''],
    [6, '인턴 일기', 4, 18, 6, false, ''],
    [7, '아침 시장', 2, 10, 7, true, ''],
    [8, '할머니의 찻집', 3, 15, 8, true, ''],
  ]
  const chapterTitles = ['봄방학', '할머니의 편지', '기차 안에서', '강릉역', '바닷가 기찻길']
  for (const [n, title, level, chapters, day, inLibrary, description] of stories) {
    const story = storyId(n)
    const published = `2026-11-0${day}T00:00:00.000Z`
    s.push(['INSERT INTO stories (id, title, description, text_language_id, level_tag_id, is_learnable, is_completed, first_published_at, updated_at) VALUES (?, ?, ?, 3, ?, 1, ?, ?, ?)', [story, title, description, id('71', level), n === 3 ? 1 : 0, published, published]])
    s.push(['INSERT INTO story_translation_languages (id, story_id, language_id, position) VALUES (?, ?, 2, 1)', [`${story}:2`, story]])
    for (let c = 1; c <= chapters; c += 1) {
      const chapterTitle = n === 1 ? (chapterTitles[c - 1] ?? `제${c}장`) : `제${c}장`
      s.push(['INSERT INTO story_chapters (id, story_id, position, title, word_count, first_published_at, updated_at) VALUES (?, ?, ?, ?, 120, ?, ?)', [`${story}:${c}`, story, c, chapterTitle, published, published]])
    }
    if (inLibrary) s.push(['INSERT INTO user_story_library (id, user_id, story_id, added_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [id('81', n), USER_ID, story, stamp, stamp, stamp]])
  }
  s.push(['INSERT INTO story_tags (id, story_id, tag_id) VALUES (?, ?, ?)', [id('73', 1), storyId(1), id('72', 1)]])
  s.push(['INSERT INTO story_stats (id, like_count, reader_count, updated_at) VALUES (?, 214, 900, ?)', [storyId(1), stamp]])
  // [story, chapter, ratio, chapters read, updated]: the train most recently.
  const places = [[1, 3, 0.35, 2, '2026-12-09T01:00:00.000Z'], [2, 6, 0.2, 5, '2026-12-08T01:00:00.000Z'], [3, 6, 1, 6, '2026-12-07T01:00:00.000Z']]
  for (const [n, chapter, ratio, read, updated] of places) {
    const story = storyId(n)
    const readIds = Array.from({ length: read }, (_, c) => `${story}:${c + 1}`)
    s.push(['INSERT INTO user_story_progress (id, user_id, story_id, chapter_id, paragraph_id, ratio, read_chapter_ids, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)', [id('91', n), USER_ID, story, `${story}:${chapter}`, ratio, JSON.stringify(readIds), stamp, updated]])
  }
  TRAIN_PARAGRAPHS.forEach(([body, translation, terms], p) => {
    const paragraph = `${TRAIN_CHAPTER_3}:p${p + 1}`
    s.push(["INSERT INTO story_paragraphs (id, chapter_id, position, kind, body, asset_id, caption, updated_at) VALUES (?, ?, ?, 'text', ?, NULL, NULL, ?)", [paragraph, TRAIN_CHAPTER_3, p + 1, JSON.stringify({ text: body, marks: [] }), stamp]])
    s.push(['INSERT INTO story_paragraph_translations (id, paragraph_id, language_id, chapter_id, body, updated_at) VALUES (?, ?, 2, ?, ?, ?)', [`${paragraph}:2`, paragraph, TRAIN_CHAPTER_3, translation, stamp]])
    terms.forEach(([word, meaning, transcription], t) => {
      s.push(["INSERT INTO story_glossary_terms (id, paragraph_id, chapter_id, start_offset, char_count, source, card_id, meanings, transcription, part_of_speech_id, lemma, updated_at) VALUES (?, ?, ?, ?, ?, 'editor', NULL, ?, ?, 1, NULL, ?)",
        [`${paragraph}:t${t + 1}`, paragraph, TRAIN_CHAPTER_3, body.indexOf(word), word.length, JSON.stringify({ 2: meaning }), transcription, stamp]])
    })
  })
  return s
}

const comment = (id, name, body, hoursAgo, likeCount = 0, isLiked = false, replies = []) => ({
  id: `00000000-0000-4000-8000-0000000c${String(id).padStart(4, '0')}`, parent_id: null, paragraph_id: `${TRAIN_CHAPTER_3}:p2`, status: 'visible', body,
  hidden_reason: null, is_own: false, is_edited: false, author_deleted: false, author_name: name, author_avatar_asset_id: null, has_reported: false,
  like_count: likeCount, is_liked: isLiked,
  created_at: new Date(Date.parse('2026-12-09T02:00:00.000Z') - hoursAgo * 3_600_000).toISOString(), replies,
})

/** The answers of the comment RPCs for chapter 3 of 강릉행 기차표 (S33): the counts per paragraph and the three comments of paragraph 2. */
export function storiesRpcAnswer(name, _body, state = 'data') {
  if (name === 'fc_stories_count_chapter_comments') {
    if (state === 'empty') return []
    return [[`${TRAIN_CHAPTER_3}:p1`, 4], [`${TRAIN_CHAPTER_3}:p2`, 7], [`${TRAIN_CHAPTER_3}:p3`, 2], [null, 3]].map(([paragraph_id, comment_count]) => ({ paragraph_id, comment_count }))
  }
  if (name === 'fc_stories_list_comments') {
    if (state === 'empty') return { has_more: false, total_count: 0, items: [] }
    return {
      has_more: false,
      total_count: 3,
      items: [
        comment(1, 'Hà Linh', 'Câu này hay quá, “창밖을 보며” nghe rất tự nhiên.', 2, 4, true),
        comment(2, 'Tuấn', 'Ai giải thích giúp “\u2011며” khác “\u2011고” chỗ này không?', 26, 2, false),
        comment(3, 'Ngọc', 'Đọc tới đây là muốn đi Gangneung luôn.', 74, 0, false),
      ],
    }
  }
  if (name === 'fc_stories_toggle_comment_like') {
    return { like_count: 1, is_liked: true }
  }
  if (name === 'fc_stories_get_chapter') {
    return { paragraphs: [] }
  }
  return undefined
}
