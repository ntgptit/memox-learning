// Catalogue of the quantity messages (M24 P2, docs/process/m24-home-review/README.md): every message id whose text shows "{a} trên {b}", "{a} of {b}",
// "{a}/{b}" or "{n}%" in vi or en names the object it describes, the idea it shows, and the quantity behind each number. Read by
// scripts/quantity-keys.mjs (inventory) and scripts/check-ui.mjs (guard Q1).
//
// Why here and not in apps/web/src/l10n: l10n/ only holds the files check-structure H1 knows, and the app never reads this table at run time; the
// scripts read it with plain node. A new quantity message is added to `KEYS` in the same change as the message.
//
// Rules the inventory checks, per group of one object and one idea (a group is "what the learner reads as the same thing"):
//   - one measure: the first entry of `vars` is the measure; every key of the group measures the same base quantity (a percent counts as its base);
//   - one name: a quantity is passed under one placeholder name in the whole group.
// Objects named `format` are number formatters with no meaning of their own; `ignore` marks text that only looks like a quantity.

/** What a number belongs to. */
export const OBJECTS = {
  'exam-attempt': 'Một lượt làm đề (đang làm hoặc đã nộp)',
  'mistake-vault': 'Sổ câu sai SRS của người học',
  'exam-readiness': 'Độ sẵn sàng theo mục tiêu kỳ thi',
  'exam-sprint': 'Một lượt luyện nhanh 5 phút',
  'exam-placement': 'Một lượt đo trình độ thích ứng 10 phút',
  'exam-coach': 'Hạn mức hỏi trợ lý AI phân tích câu hỏi',
  'exam-writing': 'Một bài luyện viết TOPIK II',
  'exam-listening': 'Một bài luyện nghe chép chính tả',
  'exam-arena': 'Một đợt thi trong Đấu trường',
  'class-heatmap': 'Bản đồ điểm yếu của một lớp',
  'question-list': 'Danh sách câu đang xem lại (xem lại lượt thi, soát đề khi soạn)',
  'exam-audio': 'Đoạn nghe của một câu',
  'exam-note': 'Ghi chú của người học trong một câu',
  'study-session': 'Một phiên học (Học mới, ôn lại)',
  deck: 'Một bộ thẻ',
  'srs-card': 'Một thẻ trong hộp ôn',
  'story-reading': 'Việc đọc một truyện của người học',
  'chapter-reading': 'Việc đọc một chương đang mở trên màn đọc (M28, STY-19)',
  'ebook-exercise': 'Một khối bài tập trong ebook',
  'ebook-write': 'Một câu viết trong bài tập ebook (exercise-write)',
  'ebook-reading': 'Tiến độ đọc một cuốn sách hoặc bài học ebook',
  today: 'Việc học của hôm nay',
  'home-plan': 'Danh sách việc tiếp theo ở trang Học',
  class: 'Một lớp',
  'class-exam': 'Một đề giao trong lớp',
  'curated-deck': 'Một bộ thẻ mẫu',
  'word-list': 'Danh sách từ của một đề',
  table: 'Một bảng có phân trang',
  'authoring-flow': 'Các bước soạn đề',
  'image-batch': 'Một lượt tải ảnh của đề',
  'exam-template': 'Một mẫu đề',
  'question-report': 'Báo cáo một câu hỏi',
  'story-chapter': 'Một chương truyện khi soạn',
  story: 'Một truyện khi soạn',
  ebook: 'Một cuốn sách khi soạn',
  upload: 'Một tệp đang tải lên',
  format: 'Bộ định dạng số, không mang nghĩa riêng',
}

/** The quantities. `base` ties a derived figure (a percent) to the count it is computed from. */
export const QUANTITIES = {
  'answered-questions': { label: 'Số câu đã trả lời của lượt' },
  'current-question': { label: 'Câu đang làm (số thứ tự)' },
  'question-count': { label: 'Số câu của lượt (của phần thi khi lượt chỉ có một phần)' },
  'correct-answers': { label: 'Số câu đúng' },
  score: { label: 'Điểm' },
  'max-score': { label: 'Điểm tối đa' },
  'list-position': { label: 'Vị trí trong danh sách' },
  'list-size': { label: 'Số mục của danh sách' },
  'audio-position': { label: 'Thời điểm đang nghe' },
  'audio-duration': { label: 'Độ dài đoạn nghe' },
  'note-length': { label: 'Số ký tự đã viết' },
  'note-limit': { label: 'Số ký tự tối đa' },
  'sheet-squares': { label: 'Số ô 원고지 đã dùng (thụt đầu dòng và dấu cách tính một ô)' },
  'sheet-square-limit': { label: 'Số ô 원고지 tối đa của đề viết' },
  'current-card': { label: 'Thẻ đang học (số thứ tự)' },
  'card-count': { label: 'Số thẻ' },
  'match-round': { label: 'Lượt Ghép đôi đang chơi' },
  'match-rounds': { label: 'Số lượt Ghép đôi' },
  'step-done-cards': { label: 'Số thẻ đã qua của game đang chơi' },
  'session-percent': { label: 'Phần trăm cả phiên học (sessionLearningPercent)', base: 'session-steps' },
  'deck-learned-cards': { label: 'Số thẻ đã thuộc (hộp 100) của bộ' },
  'deck-learned-percent': { label: 'Phần trăm thẻ đã thuộc của bộ (deckLearnedPercent, catalogue/domain/deck-summary.ts)', base: 'deck-learned-cards' },
  'deck-progress-percent': { label: 'Tiến độ BR-CAT-01: trung bình progress_percent của hộp (DeckSummary.progressPercent); chỉ để xếp thứ tự, không hiện (chủ dự án 2026-12-11)', base: 'box-progress' },
  'box-position': { label: 'Hộp của thẻ' },
  'box-count': { label: 'Số hộp' },
  'box-percent': { label: 'progress_percent của hộp', base: 'box-progress' },
  'chapter-number': { label: 'Chương đang đọc (số thứ tự)' },
  'chapter-count': { label: 'Số chương của truyện' },
  'read-chapters': { label: 'Số chương đã đọc xong của truyện' },
  'story-read-percent': { label: 'Phần trăm truyện đã đọc (toContinueReading)', base: 'story-read-share' },
  'chapter-read-percent': { label: 'Phần trăm chương đã đọc theo ký tự tới dòng đang ở đầu vùng đọc (useReadingAnchor.progress, STY-19)', base: 'chapter-read-share' },
  'ebook-completion-percent': { label: 'Phần trăm hoàn thành một bài học hoặc cuốn sách ebook', base: 'ebook-read-share' },
  'today-done-cards': { label: 'Số thẻ đã học hôm nay' },
  'today-total-cards': { label: 'Số thẻ đã học cộng số thẻ còn đến hạn' },
  'today-percent': { label: 'Phần trăm hôm nay (todayProgress)', base: 'today-done-cards' },
  'plan-position': { label: 'Việc đang xem (số thứ tự)' },
  'plan-size': { label: 'Số việc' },
  members: { label: 'Số người đã vào lớp' },
  'member-limit': { label: 'Số người tối đa' },
  'shown-items': { label: 'Số mục đang hiện' },
  'item-count': { label: 'Số mục' },
  'range-end': { label: 'Mục cuối của trang' },
  page: { label: 'Trang đang xem' },
  'page-count': { label: 'Số trang' },
  'done-items': { label: 'Số mục đã xong' },
  'translated-paragraphs': { label: 'Số đoạn đã dịch' },
  'missing-audio-files': { label: 'Số slot âm thanh của sách chưa có tệp MP3' },
  'audio-file-count': { label: 'Số slot âm thanh của sách' },
  'published-chapters': { label: 'Số chương đã xuất bản' },
  'upload-percent': { label: 'Phần trăm đã tải lên', base: 'upload-bytes' },
  'any-number': { label: 'Một số bất kỳ (bộ định dạng)' },
}

/** The ideas a group can show. */
export const IDEAS = {
  progress: 'Đã đi được bao xa (thẻ tóm tắt, thanh tiến độ, dòng "đã trả lời n trên m")',
  position: 'Đang đứng ở đâu (màn đang làm, đang đọc, đang xem)',
  'step-progress': 'Tiến độ của game đang chơi trong một phiên học',
  'match-progress': 'Lượt và cặp đã ghép của Ghép đôi',
  correct: 'Số câu đúng',
  score: 'Điểm',
  'learned-share': 'Bộ thẻ đã thuộc bao nhiêu ("Đã thuộc N%")',
  'box-progress': 'Thẻ đang ở hộp nào, hộp đó bao nhiêu phần trăm',
  length: 'Độ dài so với giới hạn',
  seats: 'Chỗ trong lớp',
  'question-fill': 'Số câu đã có so với số câu đề cần',
  preview: 'Phần đang hiện của một danh sách',
  range: 'Khoảng mục đang hiện',
  page: 'Trang đang xem',
  upload: 'Tải lên',
  matched: 'Ô đã có ảnh mới',
  'range-cover': 'Số câu các dải của mẫu đề phủ',
  'correct-rate': 'Tỉ lệ trả lời đúng',
  translation: 'Đoạn đã dịch',
  publishing: 'Chương đã xuất bản',
  'missing-audio': 'Tệp âm thanh còn thiếu',
  'chapters-read': 'Số chương đã đọc xong trên tổng số chương của truyện',
  format: 'Chỉ định dạng',
}

/**
 * Drift groups known and waiting for an owner decision: the inventory still reports them, the guard does not block them. Remove an entry when the
 * decision lands and the keys agree.
 */
export const PENDING = {}

/**
 * Words that name one group across the app: a quantity message of the group's object whose text holds the word (any case) belongs to that group,
 * and every message of the group holds it, so one label never stands for two formulas. "Đã thuộc" is the share of cards in box 100
 * (deckLearnedPercent), the one figure of a deck on every screen (owner 2026-12-11); the BR-CAT-01 average only orders the decks and has no label.
 */
export const LABELS = {
  'deck · learned-share': { vi: 'Đã thuộc', en: 'learned' },
}

/**
 * The main number of an object (M24 P2b, owner 2026-12-11): the number on the bar of its card, row or page. Every key marked `primary: true` draws it
 * and must measure this quantity (as its base), on every screen: one deck is "Đã thuộc N%" on the home page, the deck tab and the deck page alike.
 * Read by quantity-keys.mjs primaryProblems (check-ui Q1, scripts/quantity-keys.test.mjs).
 */
export const PRIMARY = {
  deck: 'deck-learned-percent',
  'exam-attempt': 'answered-questions',
  'study-session': 'session-percent',
  'story-reading': 'story-read-percent',
  today: 'today-done-cards',
}

const exam = (idea, vars, extra = {}) => ({ object: 'exam-attempt', idea, vars, ...extra })
const main = { primary: true }

/** Message id → { object, idea, vars: { placeholder: quantity } } (the measure first), or { ignore: reason }. */
export const KEYS = {
  // Exam attempt: how far (answered), where (current question), result.
  'home.next.exam.bar': exam('progress', { answered: 'answered-questions', total: 'question-count' }, main),
  'home.next.exam.barSkill': exam('progress', { answered: 'answered-questions', total: 'question-count' }, main),
  'home.exam.running': exam('progress', { answered: 'answered-questions', total: 'question-count' }, main),
  'exam.open.progress': exam('progress', { answered: 'answered-questions', total: 'question-count' }, main),
  'exam.detail.runningAnswered': exam('progress', { answered: 'answered-questions', total: 'question-count' }, main),
  'exam.palette.summary': exam('progress', { answered: 'answered-questions', total: 'question-count' }),
  'exam.result.answeredOf': exam('progress', { answered: 'answered-questions', total: 'question-count' }),
  'exam.attempt.position': exam('position', { number: 'current-question', total: 'question-count' }),
  'exam.attempt.questionOf': exam('position', { number: 'current-question', total: 'question-count' }),
  'exam.result.sectionLine': exam('correct', { correct: 'correct-answers', total: 'question-count' }),
  'exam.result.sectionLineBlank': exam('correct', { correct: 'correct-answers', total: 'question-count' }),
  'exam.row.correctOf': exam('correct', { correct: 'correct-answers', total: 'question-count' }),
  'exam.row.score': exam('score', { score: 'score', max: 'max-score' }),
  'exam.score.ofMax': exam('score', { score: 'score', max: 'max-score' }),
  'exam.row.attemptsBest': exam('score', { score: 'score', max: 'max-score' }),
  'exam.result.sectionScore': exam('score', { score: 'score', max: 'max-score' }),
  'stats.links.examDetail': exam('score', { score: 'score', max: 'max-score' }),
  'exam.review.position': { object: 'question-list', idea: 'position', vars: { position: 'list-position', total: 'list-size' } },
  'exam.authoring.position': { object: 'question-list', idea: 'position', vars: { position: 'list-position', total: 'list-size' } },
  'exam.audio.positionOf': { object: 'exam-audio', idea: 'position', vars: { position: 'audio-position', duration: 'audio-duration' } },
  'exam.download.mediaProgress': { object: 'image-batch', idea: 'progress', vars: { done: 'done-items', total: 'item-count' } },
  'exam.drill.progress': { object: 'question-list', idea: 'correct', vars: { conquered: 'correct-answers', total: 'question-count' } },
  'exam.drill.completeBody': { object: 'question-list', idea: 'correct-rate', vars: { conquered: 'correct-answers', total: 'question-count', percent: 'any-number' } },
  'exam.mistakes.summary': { object: 'mistake-vault', idea: 'progress', vars: { mastered: 'done-items', total: 'item-count' } },
  'exam.mistakes.allMastered': { object: 'mistake-vault', idea: 'progress', vars: { mastered: 'done-items', total: 'item-count' } },
  'exam.mistakes.skillCount': { object: 'mistake-vault', idea: 'progress', vars: { mastered: 'done-items', total: 'item-count' } },
  'exam.readiness.percentLabel': { object: 'exam-readiness', idea: 'progress', vars: { percent: 'any-number' } },
  'exam.sprint.progress': { object: 'exam-sprint', idea: 'position', vars: { current: 'current-question', total: 'question-count' } },
  'exam.sprint.completeBody': { object: 'exam-sprint', idea: 'correct-rate', vars: { correct: 'correct-answers', total: 'question-count', percent: 'any-number' } },
  'exam.placement.progress': { object: 'exam-placement', idea: 'position', vars: { current: 'current-question', total: 'question-count' } },
  'exam.placement.resultSummary': { object: 'exam-placement', idea: 'correct', vars: { correct: 'correct-answers', total: 'question-count' } },
  'exam.coach.quotaRemaining': { object: 'exam-coach', idea: 'progress', vars: { remaining: 'done-items', limit: 'item-count' } },
  'exam.writing.charProgress': { object: 'exam-writing', idea: 'length', vars: { count: 'sheet-squares', max: 'sheet-square-limit' } },
  'exam.writing.teacherScore': { object: 'exam-writing', idea: 'score', vars: { score: 'score', max: 'max-score' } },
  'exam.listening.dictationScore': { object: 'exam-listening', idea: 'correct-rate', vars: { correct: 'correct-answers', total: 'item-count', percent: 'any-number' } },
  'exam.arena.higherThan': { object: 'exam-arena', idea: 'progress', vars: { percent: 'any-number' } },
  'exam.arena.topBand': { object: 'exam-arena', idea: 'progress', vars: { percent: 'any-number' } },
  'exam.arena.certRank': { object: 'exam-arena', idea: 'position', vars: { rank: 'list-position', total: 'list-size' } },
  'exam.arena.certScore': { object: 'exam-arena', idea: 'score', vars: { score: 'score', max: 'max-score', percent: 'any-number' } },
  'exam.heatmap.cellAria': { object: 'class-heatmap', idea: 'correct-rate', vars: { percent: 'any-number' } },
  'exam.heatmap.cellDetail': { object: 'class-heatmap', idea: 'progress', vars: { wrong: 'done-items', attempts: 'item-count' } },
  'exam.heatmap.studentAvg': { object: 'class-heatmap', idea: 'score', vars: { percent: 'any-number' } },
  'exam.note.count': { object: 'exam-note', idea: 'length', vars: { count: 'note-length', max: 'note-limit' } },

  // Study session.
  'study.positionLabel': { object: 'study-session', idea: 'position', vars: { current: 'current-card', total: 'card-count' } },
  'study.learn.position': { object: 'study-session', idea: 'position', vars: { current: 'current-card', total: 'card-count' } },
  'study.match.progress': { object: 'study-session', idea: 'match-progress', vars: { block: 'match-round', blocks: 'match-rounds', matched: 'done-items', total: 'item-count' } },
  'home.next.resume.bar': { object: 'study-session', idea: 'step-progress', vars: { done: 'step-done-cards', total: 'card-count' } },
  'home.next.resume.progress': { object: 'study-session', idea: 'progress', primary: true, vars: { percent: 'session-percent' } },
  'resume.summary': { object: 'study-session', idea: 'progress', primary: true, vars: { percent: 'session-percent' } },
  'resume.description': { object: 'study-session', idea: 'progress', primary: true, vars: { percent: 'session-percent' } },
  'study.progressPercent': { object: 'study-session', idea: 'progress', primary: true, vars: { percent: 'session-percent' } },

  // Deck and card.
  'deck.cover.learned': { object: 'deck', idea: 'learned-share', primary: true, vars: { percent: 'deck-learned-percent' } },
  'deck.page.learnedLine': { object: 'deck', idea: 'learned-share', primary: true, vars: { percent: 'deck-learned-percent', learned: 'deck-learned-cards', total: 'card-count' } },
  'home.progress.learnedShare': { object: 'deck', idea: 'learned-share', primary: true, vars: { percent: 'deck-learned-percent' } },
  'review.box.label': { object: 'srs-card', idea: 'box-progress', vars: { percent: 'box-percent', box: 'box-position', total: 'box-count' } },
  'review.box.learned': { object: 'srs-card', idea: 'box-progress', vars: { percent: 'box-percent' } },
  'deck.relearn.body': { ignore: '"{count} of {name}" in en: a number of cards of a named deck, not a ratio' },

  // Story reading.
  'story.continue.chapter': { object: 'story-reading', idea: 'position', vars: { number: 'chapter-number', total: 'chapter-count' } },
  'home.reading.chapter': { object: 'story-reading', idea: 'position', vars: { number: 'chapter-number', total: 'chapter-count' } },
  'story.reader.place': { object: 'story-reading', idea: 'position', vars: { number: 'chapter-number', total: 'chapter-count' } },
  'story.reader.progress': { object: 'chapter-reading', idea: 'progress', vars: { percent: 'chapter-read-percent' } },
  'story.continue.read': { object: 'story-reading', idea: 'progress', primary: true, vars: { percent: 'story-read-percent' } },
  'story.detail.progressCount': { object: 'story-reading', idea: 'chapters-read', vars: { done: 'read-chapters', total: 'chapter-count' } },

  // Ebook exercises and reading progress.
  'ebooks.exercise.score': { object: 'ebook-exercise', idea: 'correct', vars: { correct: 'correct-answers', total: 'item-count' } },
  'ebooks.exercise.statusSummary': { object: 'ebook-exercise', idea: 'correct', vars: { correct: 'correct-answers', total: 'item-count' } },
  'ebooks.studyGuide.afterCheckProgressHint': {
    object: 'ebook-exercise',
    idea: 'progress',
    vars: { checked: 'done-items', total: 'item-count' },
  },
  'ebooks.write.countMax': { object: 'ebook-write', idea: 'length', vars: { count: 'note-length', max: 'note-limit' } },
  'ebooks.write.countRange': { object: 'ebook-write', idea: 'length', vars: { count: 'note-length', max: 'note-limit' } },
  'ebooks.progress.percent': { object: 'ebook-reading', idea: 'progress', vars: { percent: 'ebook-completion-percent' } },
  'ebooks.progress.reading': { object: 'ebook-reading', idea: 'progress', vars: { percent: 'ebook-completion-percent' } },
  'ebooks.progress.exercises': { object: 'ebook-exercise', idea: 'progress', vars: { checked: 'done-items', total: 'item-count' } },
  'ebooks.detail.chapterPercent': { object: 'ebook-reading', idea: 'progress', vars: { percent: 'ebook-completion-percent' } },
  'ebooks.detail.chapterExercises': { object: 'ebook-exercise', idea: 'progress', vars: { checked: 'done-items', total: 'item-count' } },
  'home.reading.ebookChapter': { object: 'ebook-reading', idea: 'position', vars: { number: 'chapter-number', total: 'chapter-count' } },

  // Today and the home plan.
  'home.top.todayCards': { object: 'today', idea: 'progress', primary: true, vars: { done: 'today-done-cards', total: 'today-total-cards' } },
  'today.progress.line': { object: 'today', idea: 'progress', primary: true, vars: { done: 'today-done-cards', total: 'today-total-cards', percent: 'today-percent' } },
  'home.next.position': { object: 'home-plan', idea: 'position', vars: { n: 'plan-position', total: 'plan-size' } },
  'home.next.slide.label': { object: 'home-plan', idea: 'position', vars: { n: 'plan-position', total: 'plan-size' } },

  // Classes, curated decks, word lists, tables.
  'class.invite.joinedOf': { object: 'class', idea: 'seats', vars: { count: 'members', max: 'member-limit' } },
  'class.mine.progressCount': { object: 'class', idea: 'progress', vars: { done: 'done-items', total: 'item-count' } },
  'class.assignments.completion': { object: 'class', idea: 'progress', vars: { done: 'done-items', total: 'item-count' } },
  'class.exams.rowMeta': { object: 'class-exam', idea: 'question-fill', vars: { count: 'question-count', total: 'item-count' } },
  'exam.authoring.questionFill': { object: 'class-exam', idea: 'question-fill', vars: { count: 'question-count', total: 'item-count' } },
  'curated.previewTitle': { object: 'curated-deck', idea: 'preview', vars: { shown: 'shown-items', total: 'item-count' } },
  'exam.words.shown': { object: 'word-list', idea: 'preview', vars: { shown: 'shown-items', total: 'item-count' } },
  'exam.list.showing': { object: 'table', idea: 'preview', vars: { shown: 'shown-items', total: 'item-count' } },
  'common.table.range': { object: 'table', idea: 'range', vars: { to: 'range-end', total: 'item-count' } },
  'common.table.pageOf': { object: 'table', idea: 'page', vars: { page: 'page', pages: 'page-count' } },

  // Admin.
  'admin.exams.flow.stepOf': { object: 'authoring-flow', idea: 'position', vars: { at: 'list-position', total: 'list-size' } },
  'admin.exams.images.uploading': { object: 'image-batch', idea: 'upload', vars: { done: 'done-items', total: 'item-count' } },
  'admin.media.upload.progress': { object: 'image-batch', idea: 'upload', vars: { done: 'done-items', total: 'item-count' } },
  'admin.exams.images.summary.matched': { object: 'image-batch', idea: 'matched', vars: { done: 'done-items', total: 'item-count' } },
  'admin.exams.templates.ranges.ok': { object: 'exam-template', idea: 'range-cover', vars: { done: 'done-items', total: 'item-count' } },
  'admin.exams.templates.ranges.bad': { object: 'exam-template', idea: 'range-cover', vars: { done: 'done-items', total: 'item-count' } },
  'admin.exams.templates.structure.total': { object: 'exam-template', idea: 'range-cover', vars: { done: 'done-items', total: 'item-count' } },
  'admin.exams.templates.structure.problem.total_mismatch': { object: 'exam-template', idea: 'range-cover', vars: { done: 'done-items', total: 'item-count' } },
  'admin.exams.report.rate': { object: 'question-report', idea: 'correct-rate', vars: { correct: 'correct-answers', answered: 'answered-questions' } },
  'admin.stories.chapter.translated': { object: 'story-chapter', idea: 'translation', vars: { translated: 'translated-paragraphs', total: 'item-count' } },
  'admin.stories.chapterCount': { object: 'story', idea: 'publishing', vars: { published: 'published-chapters', total: 'chapter-count' } },
  'ebooks.admin.publish.chapters': { object: 'ebook', idea: 'publishing', vars: { published: 'published-chapters', total: 'chapter-count' } },
  'ebooks.admin.publish.audioMissing': { object: 'ebook', idea: 'missing-audio', vars: { missing: 'missing-audio-files', total: 'audio-file-count' } },
  'admin.stories.field.coverUploading': { object: 'upload', idea: 'upload', vars: { percent: 'upload-percent' } },

  // Number formatters.
  'stats.percent': { object: 'format', idea: 'format', vars: { value: 'any-number' } },
  'exam.overview.percent': { object: 'format', idea: 'format', vars: { value: 'any-number' } },
}
