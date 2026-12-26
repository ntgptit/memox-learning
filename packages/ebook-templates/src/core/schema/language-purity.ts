import type { EbookChapterDocument } from './document.ts'

const BOOK_SOURCE_LANGUAGE = 'ko'

const VIETNAMESE_DIACRITICS_REGEX =
  /[ăâđêôơưĂÂĐÊÔƠƯáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i

export interface SourceLanguageIssue {
  path: string
  text: string
  reason: 'vietnamese_diacritics'
}

function answersInOtherLanguage(payload: { responseLanguage?: string }): boolean {
  const language = payload.responseLanguage
  return language !== undefined && language.split('-')[0]?.toLowerCase() !== BOOK_SOURCE_LANGUAGE
}

function otherLanguageAnswerPaths(doc: EbookChapterDocument): Set<string> {
  const paths = new Set<string>()
  const addItems = (prefix: string, payload: { responseLanguage?: string; items: ReadonlyArray<{ sampleAnswer?: string }> }) => {
    if (!answersInOtherLanguage(payload)) return
    payload.items.forEach((item, idx) => {
      if (item.sampleAnswer !== undefined) paths.add(`${prefix}.payload.items[${String(idx)}].sampleAnswer`)
    })
  }
  doc.pages.forEach((page, pageIdx) => {
    page.blocks.forEach((block, blockIdx) => {
      const prefix = `pages[${String(pageIdx)}].blocks[${String(blockIdx)}]`
      if (block.kind === 'exercise-write') addItems(prefix, block.payload)
      if (block.kind !== 'exercise-set') return
      block.payload.parts.forEach((part, partIdx) => {
        if (part.kind === 'exercise-write') addItems(`${prefix}.payload.parts[${String(partIdx)}]`, part.payload)
      })
    })
  })
  return paths
}

/** A book that explains in Vietnamese also prints the name of its note boxes in Vietnamese. */
function printedNoteLabelPaths(doc: EbookChapterDocument): string[] {
  if (doc.explanation?.language !== 'vi') return []
  return doc.pages.flatMap((page, pageIdx) =>
    page.blocks.flatMap((block, blockIdx) =>
      block.kind === 'page-note' && block.payload.label !== undefined ? [`pages[${String(pageIdx)}].blocks[${String(blockIdx)}].payload.label`] : [],
    ),
  )
}

function inspectValue(value: unknown, path: string, issues: SourceLanguageIssue[], skipped: ReadonlySet<string>): void {
  if (skipped.has(path)) return
  if (typeof value === 'string') {
    if (VIETNAMESE_DIACRITICS_REGEX.test(value.normalize('NFC'))) {
      issues.push({
        path,
        text: value,
        reason: 'vietnamese_diacritics',
      })
    }
    return
  }

  if (Array.isArray(value)) {
    for (let idx = 0; idx < value.length; idx += 1) {
      inspectValue(value[idx], `${path}[${idx}]`, issues, skipped)
    }
    return
  }

  if (value !== null && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      inspectValue(entry, `${path}.${key}`, issues, skipped)
    }
  }
}

export function findUnexpectedLocalizedText(doc: EbookChapterDocument): SourceLanguageIssue[] {
  const issues: SourceLanguageIssue[] = []
  inspectValue(doc.pages, 'pages', issues, new Set([...otherLanguageAnswerPaths(doc), ...printedNoteLabelPaths(doc)]))
  return issues
}
