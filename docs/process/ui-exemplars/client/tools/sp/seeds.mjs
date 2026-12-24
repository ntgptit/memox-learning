// Local data for a real page measured against its concept (SP), put in through the e2e build's `window.__studybloomE2E.execute` after the page opens.
// `s05`: the Học page as S05 draws it (M23 WP 23.12): five decks (Món ăn Hàn Quốc 6 due, Business English 3, Giao thông công cộng 2, Japanese N3 3, Du lịch
// Seoul 10 new), three stories being read, a TOPIK I paper with a running mock attempt and three submitted ones, and a TOPIK II paper never taken.
// The clock of both sides is 2026-12-09 09:00 (+07): a card answered on 2026-12-01 in box 1 is due.
import { librarySeed } from '../../../../../../scripts/verify-screen.mjs'

const USER_ID = '00000000-0000-4000-8000-000000000001'
const STAMP = '2026-11-01T00:00:00.000Z'
const id = (prefix, n) => `00000000-0000-4000-8000-${prefix}${String(n).padStart(12 - prefix.length, '0')}`

function deckRows() {
  const s = []
  s.push(["INSERT INTO languages (id, code, name, text_direction) VALUES ('1','en','English','ltr'),('2','vi','Vietnamese','ltr'),('3','ko','Korean','ltr'),('4','ja','Japanese','ltr')", []])
  ;[0, 1, 2, 3, 4, 5, 6, 7, 100].forEach((position, index) => {
    const interval = position >= 1 && position <= 7 ? [1, 2, 3, 7, 14, 30, 90][position - 1] * 86_400_000 : 0
    s.push(["INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'move_to_first_box', ?, ?)", [id('b', index), USER_ID, position, interval, Math.floor((index * 100) / 8), STAMP, STAMP]])
  })
  // [name, first, second, words (in card order), due count, new count]; the other cards sit in box 5, not due.
  const decks = [
    ['Món ăn Hàn Quốc', 3, 2, ['김치찌개', '국수', '비빔밥', '떡볶이', '불고기', '냉면', '만두', '김밥', '라면', '순두부', '갈비', '잡채'], 6, 0, ['guk-su']],
    ['Business English', 1, 2, ['agenda', 'deadline', 'invoice', 'negotiate'], 3, 0, []],
    ['Giao thông công cộng', 3, 2, ['지하철', '버스', '택시', '기차', '정류장'], 2, 0, []],
    ['Japanese N3', 4, 1, ['挑戦', '成長', '学ぶ'], 3, 0, []],
    ['Du lịch Seoul', 3, 2, ['여행', '공항', '호텔', '지도', '여권', '가방', '사진', '바다', '산', '시장', '박물관', '궁', '카페', '식당', '표', '역', '길', '다리', '강', '공원', '극장', '병원', '은행', '우체국'], 0, 10, []],
  ]
  let card = 0
  decks.forEach(([name, first, second, words, due, fresh, transcriptions], d) => {
    const deckId = id('d', d + 1)
    s.push(["INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, ?, ?, ?, '', 0, ?, ?)", [deckId, USER_ID, first, second, name, `2026-11-0${d + 1}T00:00:00.000Z`, STAMP]])
    words.forEach((word, w) => {
      card += 1
      const cardId = id('c', card)
      const created = new Date(Date.UTC(2026, 10, 1, 0, 0, w)).toISOString()
      // The due cards are the second to the (due+1)th, the first answered earliest, so the card due first of Món ăn Hàn Quốc is 국수 (S05b).
      const isDue = w >= 1 && w <= due
      const isNew = words.length - w <= fresh
      const position = isNew ? 0 : isDue ? 1 : 5
      const answered = isNew ? null : isDue ? new Date(Date.UTC(2026, 10, 30, w)).toISOString() : '2026-12-01T00:00:00.000Z'
      s.push(['INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [cardId, USER_ID, deckId, created, created]])
      s.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, transcription, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?, ?)", [id('f', card), USER_ID, cardId, word, w === 1 ? (transcriptions[0] ?? null) : null, created, created]])
      s.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [id('e', card), USER_ID, cardId, `nghĩa ${w}`, created, created]])
      s.push(['INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, (SELECT id FROM srs_boxes WHERE position = ?), 1, 1, 0, ?, ?, ?)', [cardId, USER_ID, position, answered, created, created]])
    })
  })
  // Yesterday: 18 minutes and 42 cards (S05 "Hoạt động").
  s.push(["INSERT INTO study_days (id, owner_id, device_id, day, total_ms) VALUES (?, ?, 'sp', '2026-12-08', ?)", [id('a', 1), USER_ID, 18 * 60_000]])
  s.push(['INSERT INTO study_day_pair_stats (id, owner_id, study_day_id, lower_language_id, higher_language_id, right_count, wrong_count, right_repeat_count, wrong_repeat_count) VALUES (?, ?, ?, 2, 3, 40, 2, 0, 0)', [id('a', 2), USER_ID, id('a', 1)]])
  for (let n = 1; n <= 42; n += 1) s.push(["INSERT INTO study_day_cards (id, owner_id, pair_stat_id, card_id, status) VALUES (?, ?, ?, ?, 'repeated')", [id('g', n), USER_ID, id('a', 2), id('c', n)]])
  return s
}

function storyRows() {
  const s = []
  const stories = [
    ['강릉행 기차표', 'Sơ cấp 2', 12, 3, '2026-12-08T20:00:00.000Z', false],
    ['세 번째 문', 'Trung cấp 2', 20, 6, '2026-12-07T20:00:00.000Z', false],
    ['노란 우산', 'Sơ cấp 1', 6, 6, '2026-12-05T20:00:00.000Z', true],
  ]
  stories.forEach(([title, level, chapters, at, updated, finished], i) => {
    const storyId = id('5', i + 1)
    const tagId = id('7', i + 1)
    s.push(["INSERT INTO content_tags (id, kind, slug, name, sort_order) VALUES (?, 'level', ?, ?, ?)", [tagId, `lv${i}`, level, i]])
    s.push(['INSERT INTO stories (id, title, description, text_language_id, level_tag_id, is_learnable, is_completed, first_published_at, updated_at) VALUES (?, ?, \'\', 3, ?, 0, 1, ?, ?)', [storyId, title, tagId, STAMP, STAMP]])
    const ids = []
    for (let c = 1; c <= chapters; c += 1) {
      const chapterId = `${storyId}:${c}`
      ids.push(chapterId)
      s.push(['INSERT INTO story_chapters (id, story_id, position, title, word_count) VALUES (?, ?, ?, ?, 100)', [chapterId, storyId, c, `Chương ${c}`]])
    }
    s.push(['INSERT INTO user_story_library (id, user_id, story_id, added_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [id('8', i + 1), USER_ID, storyId, STAMP, STAMP, STAMP]])
    const read = finished ? ids : ids.slice(0, at - 1)
    s.push(['INSERT INTO user_story_progress (id, user_id, story_id, chapter_id, paragraph_id, ratio, read_chapter_ids, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, 1, ?, ?, ?)', [id('9', i + 1), USER_ID, storyId, ids[at - 1], JSON.stringify(read), updated, updated]])
  })
  return s
}

function examRows() {
  const format = id('e', 1)
  const scale = id('e', 2)
  const s = [
    ['INSERT INTO exam_formats (id, code, delivery, name) VALUES (?, ?, ?, ?)', [format, 'topik-i', 'paper', 'TOPIK I']],
    ['INSERT INTO exam_scoring_scales (id, blueprint_id, version) VALUES (?, ?, 1)', [scale, 'blueprint-topik-i']],
    ...[[1, 80], [2, 140]].map(([level, min]) => ['INSERT INTO exam_scoring_bands (id, scale_id, level, min_total) VALUES (?, ?, ?, ?)', [`${scale}:${level}`, scale, level, min]]),
  ]
  const papers = [['TOPIK I kỳ 102', 70], ['TOPIK II kỳ 96', 50]]
  const versions = papers.map(([title, questions], index) => {
    const examId = id('e1', index)
    const versionId = id('e2', index)
    s.push(['INSERT INTO exams (id, vocabulary_deck_id) VALUES (?, NULL)', [examId]])
    s.push([
      `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
       VALUES (?, ?, 1, ?, ?, 200, 6000, '2026-11-11T00:00:00.000Z', NULL, ?, ?, ?, ?)`,
      [versionId, examId, scale, questions, JSON.stringify({ code: `p${index}`, title }), JSON.stringify({ code: 'topik-i', delivery: 'paper', name: 'TOPIK I' }),
        JSON.stringify([{ skill: 'reading', position: 1, question_count: questions, duration_seconds: 6000, max_score: 200 }]), JSON.stringify({ id: 'blueprint-topik-i', version: 1 })],
    ])
    return versionId
  })
  // The running mock attempt (22 answered: "câu 23 trên 70"), and three submitted attempts on the same paper.
  const running = id('e3', 0)
  s.push(["INSERT INTO exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, last_activity_at, assignment_id) VALUES (?, ?, ?, 'mock', 'reading', 'in_progress', '2026-12-09T01:30:00.000Z', '2026-12-09T03:10:00.000Z', NULL, '2026-12-09T01:50:00.000Z', NULL)", [running, USER_ID, versions[0]]])
  for (let n = 1; n <= 22; n += 1) s.push(['INSERT INTO exam_attempt_answers (id, attempt_id, user_id, question_ref, answer, time_ms, checked_at, is_correct, saved_at) VALUES (?, ?, ?, ?, ?, 30000, NULL, NULL, ?)', [`${running}:q${n}`, running, USER_ID, `q${n}`, JSON.stringify(1), '2026-12-09T01:40:00.000Z']])
  for (let n = 1; n <= 3; n += 1) {
    const at = `2026-11-2${n}T02:00:00.000Z`
    s.push(["INSERT INTO exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, last_activity_at, assignment_id) VALUES (?, ?, ?, 'practice', 'reading', 'submitted', ?, NULL, ?, ?, NULL)", [id('e4', n), USER_ID, versions[0], at, at, at]])
  }
  return s
}

export function s05Seed() {
  return [...deckRows(), ...storyRows(), ...examRows()]
}

/** The curated library S05 lists (fc_content_list_curated_decks). */
export const S05_LIBRARY = [
  ['공항에서', 'Ở sân bay', 40], ['병원에서', 'Ở bệnh viện', 32], ['카페에서', 'Gọi đồ ở quán cà phê', 28], ['시장에서', 'Ở chợ', 30],
].map(([first, second, count], i) => ({
  id: `00000000-0000-4000-8000-0000000cd00${i}`, first_language_id: 3, second_language_id: 2, first_name: first, second_name: second, description: '', version: 1,
  card_count: count, source_name: 'MemoX', tags: [], my_copies: 0, my_latest_version: null,
}))

// Xem trước bộ mẫu S21 (24.2j): "공항에서" với sáu thẻ đầu của concept.
export const S21_PREVIEW = {
  ...S05_LIBRARY[0], cards: [['여권', 'hộ chiếu'], ['탑승권', 'thẻ lên máy bay'], ['출국', 'xuất cảnh'], ['수하물', 'hành lý ký gửi'], ['환전', 'đổi tiền'], ['면세점', 'cửa hàng miễn thuế']]
    .map(([first, second]) => ({ first_text: first, first_transcription: null, first_example: null, second_text: second, second_transcription: null, second_example: null })),
}

// `decks`: bộ thẻ của S15 và S16 (WP 23.17). Hằng riêng để không lẫn với `s05`.
const DECKS_STAMP = '2026-01-01T00:00:00.000Z'
// Một giờ trước giờ ghim của bộ đo (2026-12-09 09:00 +07 = 02:00Z): thẻ "vừa trả lời" chưa đến hạn.
const DECKS_JUST_ANSWERED = '2026-12-09T01:00:00.000Z'
export const deckId = (n) => `00000000-0000-4000-8000-00000000d${String(n).padStart(3, '0')}`

// Giống dữ liệu mẫu của concept S15/S16: 6 bộ gốc (bộ 5 có hai bộ con), "Món ăn Hàn Quốc" 12 thẻ.
// box: 0 mới, 1 đến hạn (trả lời từ lâu), 100 đã thuộc, 3/4 chưa đến hạn.
export function decksSeed() {
  const base = librarySeed().filter((s) => !/INTO (decks|cards|card_sides|card_progress|languages)/.test(s[0]))
  const st = [["INSERT INTO languages (id, code, name, text_direction) VALUES ('1','en','English','ltr'),('2','vi','Vietnamese','ltr'),('3','ko','Korean','ltr'),('4','ja','Japanese','ltr')", []], ...base]
  const decks = [
    [1, null, 'Món ăn Hàn Quốc', 3, 2], [2, null, 'Business English', 1, 2], [3, null, 'Giao thông công cộng', 3, 2],
    [4, null, 'Japanese N3', 4, 1], [5, null, 'TOPIK II, 2000 từ', 3, 2], [6, null, 'Du lịch Seoul', 3, 2],
    [7, 5, 'Sơ cấp', 3, 2], [8, 5, 'Trung cấp', 3, 2],
  ]
  for (const [n, parent, name, a, b] of decks) {
    st.push(["INSERT INTO decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, '', 0, ?, ?)", [deckId(n), USER_ID, parent === null ? null : deckId(parent), a, b, name, DECKS_STAMP, DECKS_STAMP]])
  }
  const food = [['김치찌개', 'canh kim chi', 1], ['국수', 'mì sợi', 1], ['비빔밥', 'cơm trộn', 0], ['떡볶이', 'bánh gạo cay', 100], ['불고기', 'thịt bò xào', 1], ['냉면', 'mì lạnh', 4], ['김밥', 'cơm cuộn rong biển', 3], ['잡채', 'miến trộn', 0], ['순두부', 'đậu hũ non', 100], ['만두', 'bánh xếp', 100], ['라면', 'mì gói', 100], ['삼겹살', 'ba chỉ nướng', 0]]
  const cards = [
    ...food.map(([w, m, box]) => [1, w, m, box]),
    [2, 'agenda', 'chương trình họp', 1], [2, 'budget', 'ngân sách', 1], [2, 'deadline', 'hạn chót', 1], [2, 'invoice', 'hoá đơn', 0],
    [3, '지하철', 'tàu điện ngầm', 1], [3, '버스', 'xe buýt', 1], [3, '택시', 'taxi', 0], [3, '기차', 'tàu hoả', 0], [3, '표', 'vé', 0],
    [4, '挑戦', 'challenge', 1], [4, '成長', 'growth', 1], [4, '学ぶ', 'learn', 1],
    [7, '안녕', 'xin chào', 0], [8, '여권', 'hộ chiếu', 0],
    ...Array.from({ length: 24 }, (_, i) => [6, `여행${i}`, `chuyến đi ${i}`, i < 10 ? 0 : 100]),
  ]
  cards.forEach(([deck, w, m, box], i) => {
    const cid = `00000000-0000-4000-8000-0000000d${String(i).padStart(4, '0')}`
    const answered = box === 0 ? null : box === 1 ? '2026-01-01T03:00:00.000Z' : DECKS_JUST_ANSWERED
    st.push(['INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [cid, USER_ID, deckId(deck), `2026-01-01T00:00:${String(i % 60).padStart(2, '0')}.000Z`, DECKS_STAMP]])
    st.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [`00000000-0000-4000-8000-0000001a${String(i).padStart(4, '0')}`, USER_ID, cid, w, DECKS_STAMP, DECKS_STAMP]])
    st.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [`00000000-0000-4000-8000-0000002b${String(i).padStart(4, '0')}`, USER_ID, cid, m, DECKS_STAMP, DECKS_STAMP]])
    st.push(['INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, (SELECT id FROM srs_boxes WHERE position = ?), ?, ?, 0, ?, ?, ?)', [cid, USER_ID, box, box === 0 ? 0 : 3, box === 0 ? 0 : 3, answered, DECKS_STAMP, DECKS_STAMP]])
  })
  return st
}

// `today` và `progress` (WP 23.13): S06 Hôm nay; S37 Tiến độ và S38 Chuỗi ngày học. Giống số liệu mẫu của concept (S06: 14 thẻ đến hạn trong 4 bộ, 15 thẻ mới trong 3 bộ,
// 12 thẻ đã học hôm nay; S37: 264 phút trong 14 ngày gần nhất và 224 phút trong 14 ngày trước (+18%), 248 lượt ôn 86% đúng, 36 thẻ mới thuộc, 170 thẻ cho "Mức thuộc"
// (18 thẻ 5 nấc, 24 thẻ 4 nấc, 35 thẻ 3 nấc, 50 thẻ 2 nấc, 28 thẻ 1 nấc, 15 thẻ 0 nấc), ba bài thi thử 140, 155, 168; S38: chuỗi hiện tại 15 ngày (25/11 đến 9/12), kỷ lục 32 ngày
// (1/8 đến 1/9)). Các ngày 12/11 đến 24/11 chỉ có thời gian, không có câu trả lời: không là ngày học, nên chuỗi không dài thêm. S06 dùng các bộ của `s05`; S37 và S38 chỉ có
// một bộ ẩn đủ 170 thẻ, vì các bộ đang học của S06 thêm thẻ vào hàng 0 nấc và 3 nấc.
const DAY_MS = 86_400_000
const dayKey = (utcMidnight) => new Date(utcMidnight).toISOString().slice(0, 10)
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day)

/** Study days, pair stats and the cards of two statuses. `learnedCards`: 36 card ids that became learned before today; `todayCards`: ids studied today (S06's 12). */
function studyRows(learnedCards, todayCards) {
  const s = []
  const minutes = [22, 18, 1, 35, 12, 26, 41, 15, 9, 30, 24, 1, 18, 12] // 26/11 … 9/12
  const reviewAnswers = minutes.map((m) => Math.round((m * 248) / 264))
  reviewAnswers[reviewAnswers.length - 1] += 248 - reviewAnswers.reduce((a, b) => a + b, 0)
  const days = []
  for (let n = 0; n < 32; n += 1) days.push({ day: dayKey(dayAt(2026, 8, 1) + n * DAY_MS), minutes: 0, right: 3 })
  for (let n = 0; n < 13; n += 1) days.push({ day: dayKey(dayAt(2026, 11, 12) + n * DAY_MS), minutes: 16, right: 0 })
  days.push({ day: '2026-11-25', minutes: 16, right: 1 })
  minutes.forEach((m, n) => days.push({ day: dayKey(dayAt(2026, 11, 26) + n * DAY_MS), minutes: m, right: 1, review: reviewAnswers[n] }))
  days.forEach((d, n) => {
    const dayId = id('aa', n + 1), statId = id('ab', n + 1)
    const learning = Math.floor(d.minutes * 0.3)
    const review = d.review ?? 0
    const right = Math.round(review * 0.86)
    s.push(["INSERT INTO study_days (id, owner_id, device_id, day, total_ms) VALUES (?, ?, 'sp', ?, ?)", [dayId, USER_ID, d.day, d.minutes * 60_000]])
    s.push(['INSERT INTO study_day_pair_stats (id, owner_id, study_day_id, lower_language_id, higher_language_id, right_count, wrong_count, right_repeat_count, wrong_repeat_count, learning_ms, repeating_ms) VALUES (?, ?, ?, 2, 3, ?, 0, ?, ?, ?, ?)', [statId, USER_ID, dayId, d.right, right, review - right, learning * 60_000, (d.minutes - learning) * 60_000]])
    d.statId = statId
  })
  const statOf = (day) => days.find((d) => d.day === day).statId
  learnedCards.forEach((cardId, n) => s.push(["INSERT INTO study_day_cards (id, owner_id, pair_stat_id, card_id, status) VALUES (?, ?, ?, ?, 'learned')", [id('g', 100 + n), USER_ID, statOf(dayKey(dayAt(2026, 11, 26) + (n % 13) * DAY_MS)), cardId]]))
  todayCards.forEach((cardId, n) => s.push(["INSERT INTO study_day_cards (id, owner_id, pair_stat_id, card_id, status) VALUES (?, ?, ?, ?, 'repeated')", [id('g', 200 + n), USER_ID, statOf('2026-12-09'), cardId]]))
  return s
}

const withoutStudyDays = (rows) => rows.filter(([statement]) => !/INTO (study_days|study_day_pair_stats|study_day_cards)/.test(statement))

export function todaySeed() {
  // Every deck in one pair (Hàn → Việt), as the concept's: "Ôn tất cả 14 thẻ" is the root of that pair.
  const s = withoutStudyDays(deckRows()).map(([statement, params]) => (statement.startsWith('INSERT INTO decks') ? [statement, [params[0], params[1], 3, 2, ...params.slice(4)]] : [statement, params]))
  // New cards of two decks that also have cards due, and the third card of Japanese N3 due (the S05 seed leaves it at two).
  ;[[1, 2, 0], [3, 3, 0], [4, 1, 1]].forEach(([deck, count, box], d) => {
    for (let n = 0; n < count; n += 1) {
      const cardId = id('c', 100 + d * 10 + n)
      s.push(['INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [cardId, USER_ID, id('d', deck), STAMP, STAMP]])
      s.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [id('f', 100 + d * 10 + n), USER_ID, cardId, `새 ${n}`, STAMP, STAMP]])
      s.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [id('e', 100 + d * 10 + n), USER_ID, cardId, `mới ${n}`, STAMP, STAMP]])
      s.push(['INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, (SELECT id FROM srs_boxes WHERE position = ?), ?, ?, 0, ?, ?, ?)', [cardId, USER_ID, box, box === 0 ? 0 : 1, box === 0 ? 0 : 1, box === 0 ? null : '2026-11-30T00:00:00.000Z', STAMP, STAMP]])
    }
  })
  const cards = Array.from({ length: 48 }, (_, n) => id('c', n + 1))
  s.push(...studyRows(cards.slice(12, 48), cards.slice(0, 12)))
  return s
}

export function progressSeed() {
  const s = withoutStudyDays(deckRows()).filter(([statement]) => !/INTO (decks|cards|card_sides|card_progress)/.test(statement))
  const hiddenDeck = id('d', 6)
  s.push(["INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 3, 2, 'Mức thuộc', '', 1, ?, ?)", [hiddenDeck, USER_ID, STAMP, STAMP]])
  // The library's mastery levels: [box index in deckRows (0..8), cards].
  const masteryCards = []
  ;[[8, 18], [7, 24], [5, 35], [4, 50], [2, 28], [0, 15]].forEach(([box, count]) => {
    for (let n = 0; n < count; n += 1) {
      const cardId = id('k', masteryCards.length + 1)
      masteryCards.push(cardId)
      s.push(['INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [cardId, USER_ID, hiddenDeck, STAMP, STAMP]])
      s.push(['INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, ?, 1, 1, 0, ?, ?, ?)', [cardId, USER_ID, id('b', box), box === 0 ? null : '2026-12-09T01:00:00.000Z', STAMP, STAMP]])
    }
  })
  s.push(...studyRows(masteryCards.slice(0, 36), []))
  // Practice exams graded in the period.
  ;[[140, '2026-11-28T03:00:00.000Z'], [155, '2026-12-02T03:00:00.000Z'], [168, '2026-12-07T03:00:00.000Z']].forEach(([score, at], n) => {
    s.push(['INSERT INTO exam_results (id, user_id, total_score, max_score, graded_at) VALUES (?, ?, ?, 200, ?)', [id('ee', n + 1), USER_ID, score, at]])
  })
  return s
}

/**
 * `examHub`: the exam hub as S23 draws it (owner 2026-12-23): a TOPIK I mock with 23 of 70 answers and 38 minutes left at the pinned clock, one more
 * attempt on the same exam, three exams, three practice exams, three attempts handed in and twelve mistakes due.
 */
export function examHubSeed() {
  const s = []
  const submitted = (n, versionId, score, max, at) => {
    s.push(["INSERT INTO exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, last_activity_at, assignment_id) VALUES (?, ?, ?, 'mock', NULL, 'submitted', ?, NULL, ?, ?, NULL)", [id('e4', n), USER_ID, versionId, at, at, at]])
    s.push(["INSERT INTO exam_results (id, user_id, total_score, max_score, graded_at) VALUES (?, ?, ?, ?, ?)", [id('e4', n), USER_ID, score, max, at]])
  }
  const formats = [['topik-i', 'TOPIK I', [[1, 80], [2, 140]]], ['topik-ii', 'TOPIK II', [[3, 120], [4, 150], [5, 190], [6, 230]]]]
  formats.forEach(([code, name, bands], index) => {
    const scale = id('e2', index)
    s.push(['INSERT INTO exam_formats (id, code, delivery, name) VALUES (?, ?, ?, ?)', [id('e1', index), code, 'pbt', name]])
    s.push(['INSERT INTO exam_scoring_scales (id, blueprint_id, version) VALUES (?, ?, 1)', [scale, code]])
    for (const [level, min] of bands) s.push(['INSERT INTO exam_scoring_bands (id, scale_id, level, min_total) VALUES (?, ?, ?, ?)', [`${scale}:${level}`, scale, level, min]])
  })
  // [format, title, kind, questions and minutes of Nghe, then of Đọc]
  const exams = [[0, 'TOPIK I kỳ 103', 'test', 30, 40, 40, 60], [0, 'TOPIK I kỳ 102', 'test', 30, 40, 40, 60], [1, 'TOPIK II kỳ 103', 'test', 50, 80, 54, 100],
    [0, 'Đề luyện tập 05', 'practice', 20, 30, 20, 30], [0, 'Đề luyện tập 04', 'practice', 15, 20, 15, 20], [0, 'Đề luyện tập 03', 'practice', 20, 30, 20, 30]]
  const versions = exams.map(([format, title, kind, heard, heardMinutes, read, readMinutes], index) => {
    const [code, name] = formats[format]
    const sections = [['listening', heard, heardMinutes], ['reading', read, readMinutes]].map(([skill, count, minutes], n) => ({ skill, position: n + 1, question_count: count, duration_seconds: minutes * 60, max_score: 100 }))
    s.push(['INSERT INTO exams (id, vocabulary_deck_id) VALUES (?, NULL)', [id('e5', index)]])
    s.push([
      `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
       VALUES (?, ?, 1, ?, ?, 200, ?, '2026-11-11T00:00:00.000Z', NULL, ?, ?, ?, ?)`,
      [id('e6', index), id('e5', index), id('e2', format), heard + read, (heardMinutes + readMinutes) * 60, JSON.stringify({ code: `s23-${index}`, title, kind }), JSON.stringify({ code, delivery: 'pbt', name }),
        JSON.stringify(sections), JSON.stringify({ id: code, version: 1 })],
    ])
    return id('e6', index)
  })
  const running = "INSERT INTO exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, last_activity_at, assignment_id) VALUES (?, ?, ?, ?, ?, 'in_progress', ?, ?, NULL, ?, NULL)"
  s.push([running, [id('e3', 1), USER_ID, versions[1], 'mock', null, '2026-12-09T00:58:00.000Z', '2026-12-09T02:38:00.000Z', '2026-12-09T01:58:00.000Z']])
  s.push([running, [id('e3', 2), USER_ID, versions[1], 'practice', 'listening', '2026-12-07T02:00:00.000Z', null, '2026-12-07T02:00:00.000Z']])
  for (let n = 1; n <= 23; n += 1) s.push(['INSERT INTO exam_attempt_answers (id, attempt_id, user_id, question_ref, answer, time_ms, checked_at, is_correct, saved_at) VALUES (?, ?, ?, ?, ?, 30000, NULL, NULL, ?)', [`${id('e3', 1)}:q${n}`, id('e3', 1), USER_ID, `q${n}`, JSON.stringify(1), '2026-12-09T01:40:00.000Z']])
  submitted(1, versions[1], 113, 200, '2026-11-28T03:00:00.000Z')
  submitted(2, versions[4], 27, 30, '2026-12-02T03:00:00.000Z')
  submitted(3, versions[4], 29, 30, '2026-12-05T03:00:00.000Z')
  const [due, wrong] = ['2026-12-09T01:00:00.000Z', '2026-12-08T01:00:00.000Z']
  for (let n = 1; n <= 12; n += 1) s.push(["INSERT INTO exam_mistake_vault (id, user_id, exam_id, version_id, question_ref, skill, box, wrong_count, streak, next_review_at, last_wrong_at, last_reviewed_at, mastered_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'reading', 1, 1, 0, ?, ?, NULL, NULL, ?, ?)", [id('e7', n), USER_ID, id('e5', 1), versions[1], `q${n}`, due, wrong, wrong, wrong]])
  return s
}


// `stories`: S31–S33 (M24 24.2g), shared with verify-screen's `--seed stories`.
export { storiesSeed, storyId, TRAIN_CHAPTER_3 } from '../../../../../../scripts/stories-seed.mjs'
