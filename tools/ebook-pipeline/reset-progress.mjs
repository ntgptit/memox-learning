// Reset reading progress of the signed-in test account for one book.
// authenticated has no DELETE on progress tables, so rows are updated to an empty position instead.
// Usage: node tools/ebook-pipeline/reset-progress.mjs --book N [--check]
import { pathToFileURL } from 'node:url'
import { adminClient, bookFromArgs, findBook, parseArgs, runMain } from './books.mjs'

export async function resetProgress(sb, userId, ebookId, { minRows = 0 } = {}) {
  const ch = await sb
    .from('user_ebook_chapter_progress')
    .update({ revision_id: null, page_id: null, block_id: null, char_offset: 0, block_position: 0, completion_pct: 0 })
    .eq('user_id', userId)
    .eq('ebook_id', ebookId)
    .select('chapter_id, completion_pct')
  const bk = await sb
    .from('user_ebook_book_progress')
    .update({ chapter_id: null, page_id: null, block_id: null })
    .eq('user_id', userId)
    .eq('ebook_id', ebookId)
    .select('chapter_id')
  const errors = [ch.error?.message, bk.error?.message].filter(Boolean)
  const dirty = (ch.data ?? []).some((r) => r.completion_pct !== 0) || (bk.data ?? []).some((r) => r.chapter_id !== null)
  const tooFew = (ch.data?.length ?? 0) < minRows || (bk.data?.length ?? 0) < minRows
  if (tooFew) errors.push(`expected at least ${minRows} progress row(s) per table`)
  return { ok: errors.length === 0 && !dirty, chapterRows: ch.data?.length ?? 0, bookRows: bk.data?.length ?? 0, errors }
}

export async function progressState(sb, userId, ebookId) {
  const ch = await sb
    .from('user_ebook_chapter_progress')
    .select('chapter_id, page_id, block_id, completion_pct')
    .eq('user_id', userId)
    .eq('ebook_id', ebookId)
  const bk = await sb.from('user_ebook_book_progress').select('chapter_id, page_id, block_id').eq('user_id', userId).eq('ebook_id', ebookId)
  if (ch.error || bk.error) return { ok: false, errors: [ch.error?.message, bk.error?.message].filter(Boolean) }
  const dirtyChapters = ch.data.filter((r) => r.completion_pct !== 0 || r.page_id !== null || r.block_id !== null)
  const dirtyBook = bk.data.filter((r) => r.chapter_id !== null || r.page_id !== null || r.block_id !== null)
  return { ok: dirtyChapters.length === 0 && dirtyBook.length === 0, chapterRows: ch.data.length, bookRows: bk.data.length, dirtyChapters, dirtyBook }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  runMain(async () => {
    const args = parseArgs(process.argv.slice(2))
    const book = bookFromArgs(args)
    const { sb, user } = await adminClient()
    const row = await findBook(sb, book)
    const result = args.check === 'true' ? await progressState(sb, user.id, row.id) : await resetProgress(sb, user.id, row.id)
    console.log(JSON.stringify(result))
    if (!result.ok) process.exit(1)
  })
}
