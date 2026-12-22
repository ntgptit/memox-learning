// Reset or verify cleanliness of reading progress AND exercise answers for the signed-in test account.
// authenticated has no DELETE on progress tables, so rows are updated to an empty position instead;
// active user_ebook_answers rows are tombstoned via fc_ebooks_record_answer_event when requested.
// Note: user_ebook_book_progress has one shared resume pointer per (user_id, ebook_id), so ANY dirty
// book resume pointer on the book makes progressState dirty even on single-chapter checks (B33).
// Usage:
//   node tools/ebook-pipeline/reset-progress.mjs --book N [--chapter-id UUID] [--check] [--clear-answers]
import crypto from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { adminClient, bookFromArgs, findBook, parseArgs, runMain } from './books.mjs'

function normalizeChapterIds({ chapterId = null, chapterIds = null } = {}) {
  const list = Array.isArray(chapterIds) ? chapterIds.filter(Boolean) : chapterId ? [chapterId] : []
  return list.length > 0 ? [...new Set(list)] : null
}

export function answerKey(blockId, itemId, exerciseVersion) {
  return `${blockId}:${itemId}:${String(exerciseVersion)}`
}

export async function resetChapterAnswers(sb, userId, ebookId, chapterIdsOrSingle, { onlyKeys = null } = {}) {
  const ids = normalizeChapterIds(
    Array.isArray(chapterIdsOrSingle) ? { chapterIds: chapterIdsOrSingle } : { chapterId: chapterIdsOrSingle },
  )
  let q = sb
    .from('user_ebook_answers')
    .select('chapter_id, revision_id, exercise_version, block_id, item_id, answer_json')
    .eq('user_id', userId)
    .eq('ebook_id', ebookId)
    .is('deleted_at', null)
  if (ids) q = q.in('chapter_id', ids)
  const { data: rows, error } = await q
  if (error) return { ok: false, cleared: 0, skippedUntested: 0, errors: [error.message] }
  const errors = []
  let cleared = 0
  let skippedUntested = 0
  const now = new Date(Date.now() + 5000).toISOString()
  for (const row of rows ?? []) {
    if (onlyKeys instanceof Set && !onlyKeys.has(answerKey(row.block_id, row.item_id, row.exercise_version))) {
      skippedUntested++
      continue
    }
    const { error: rpcErr } = await sb.rpc('fc_ebooks_record_answer_event', {
      p_ebook_id: ebookId,
      p_chapter_id: row.chapter_id,
      p_revision_id: row.revision_id,
      p_exercise_version: row.exercise_version,
      p_block_id: row.block_id,
      p_item_id: row.item_id,
      p_answer_json: row.answer_json,
      p_is_checked: false,
      p_is_correct: null,
      p_client_event_at: now,
      p_deleted_at: now,
      p_client_event_id: crypto.randomUUID(),
    })
    if (rpcErr) errors.push(`${row.block_id}:${row.item_id}: ${rpcErr.message}`)
    else cleared++
  }
  return { ok: errors.length === 0, cleared, skippedUntested, errors }
}

export async function resetProgress(sb, userId, ebookId, { minRows = 0, chapterId = null, chapterIds = null } = {}) {
  const ids = normalizeChapterIds({ chapterId, chapterIds })
  let chQuery = sb
    .from('user_ebook_chapter_progress')
    .update({ revision_id: null, page_id: null, block_id: null, char_offset: 0, block_position: 0, completion_pct: 0 })
    .eq('user_id', userId)
    .eq('ebook_id', ebookId)
  if (ids) chQuery = chQuery.in('chapter_id', ids)
  const ch = await chQuery.select('chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct')

  let bkQuery = sb
    .from('user_ebook_book_progress')
    .update({ chapter_id: null, page_id: null, block_id: null })
    .eq('user_id', userId)
    .eq('ebook_id', ebookId)
  if (ids) bkQuery = bkQuery.in('chapter_id', ids)
  const bk = await bkQuery.select('chapter_id, page_id, block_id')

  const errors = [ch.error?.message, bk.error?.message].filter(Boolean)
  const dirty =
    (ch.data ?? []).some((r) => r.completion_pct !== 0 || r.revision_id !== null || r.page_id !== null || r.block_id !== null || r.char_offset !== 0 || r.block_position !== 0) ||
    (bk.data ?? []).some((r) => r.chapter_id !== null || r.page_id !== null || r.block_id !== null)
  const tooFew = (ch.data?.length ?? 0) < minRows || (bk.data?.length ?? 0) < minRows
  if (tooFew) errors.push(`expected at least ${minRows} progress row(s) per table`)
  return { ok: errors.length === 0 && !dirty, chapterRows: ch.data?.length ?? 0, bookRows: bk.data?.length ?? 0, scopedChapterIds: ids, errors }
}

export async function progressState(sb, userId, ebookId, { chapterId = null, chapterIds = null } = {}) {
  const ids = normalizeChapterIds({ chapterId, chapterIds })
  let chQ = sb
    .from('user_ebook_chapter_progress')
    .select('chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct')
    .eq('user_id', userId)
    .eq('ebook_id', ebookId)
  if (ids) chQ = chQ.in('chapter_id', ids)
  const ch = await chQ

  const bk = await sb.from('user_ebook_book_progress').select('chapter_id, page_id, block_id').eq('user_id', userId).eq('ebook_id', ebookId)

  let ansQ = sb
    .from('user_ebook_answers')
    .select('chapter_id, block_id, item_id, exercise_version, is_checked')
    .eq('user_id', userId)
    .eq('ebook_id', ebookId)
    .is('deleted_at', null)
  if (ids) ansQ = ansQ.in('chapter_id', ids)
  const ans = await ansQ

  const errors = [ch.error?.message, bk.error?.message, ans.error?.message].filter(Boolean)
  if (errors.length) return { ok: false, errors }
  const dirtyChapters = (ch.data ?? []).filter(
    (r) => r.completion_pct !== 0 || r.revision_id !== null || r.page_id !== null || r.block_id !== null || r.char_offset !== 0 || r.block_position !== 0,
  )
  // Book resume pointer is shared across all chapters of the ebook: ANY non-null pointer is dirty (B33).
  const dirtyBook = (bk.data ?? []).filter((r) => r.chapter_id !== null || r.page_id !== null || r.block_id !== null)
  const activeAnswers = ans.data ?? []
  return {
    ok: dirtyChapters.length === 0 && dirtyBook.length === 0 && activeAnswers.length === 0,
    chapterRows: ch.data?.length ?? 0,
    bookRows: bk.data?.length ?? 0,
    activeAnswersCount: activeAnswers.length,
    dirtyChapters,
    dirtyBook,
    activeAnswers: activeAnswers.map((a) => ({ chapter_id: a.chapter_id, block_id: a.block_id, item_id: a.item_id, exercise_version: a.exercise_version })),
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  runMain(async () => {
    const args = parseArgs(process.argv.slice(2), { known: ['book', 'chapter-id'], boolean: ['check', 'clear-answers'] })
    const book = bookFromArgs(args)
    const isReadOnly = args.check === 'true' && args['clear-answers'] !== 'true'
    const { sb, user } = await adminClient({ book, requireExplicitTarget: !isReadOnly })
    const row = await findBook(sb, book)
    const chapterId = args['chapter-id'] ?? null
    if (args.check === 'true') {
      const result = await progressState(sb, user.id, row.id, { chapterId })
      console.log(JSON.stringify(result))
      if (!result.ok) process.exit(1)
      return
    }
    const answerClear = args['clear-answers'] === 'true' ? await resetChapterAnswers(sb, user.id, row.id, chapterId) : null
    const progress = await resetProgress(sb, user.id, row.id, { chapterId })
    const after = await progressState(sb, user.id, row.id, { chapterId })
    const ok = progress.ok && (answerClear ? answerClear.ok : true) && after.ok
    console.log(JSON.stringify({ ok, progress, ...(answerClear ? { answerClear } : {}), after }))
    if (!ok) process.exit(1)
  })
}
