import {
  BOOK3_ARTIFACT_PAGE,
  BOOK3_ARTIFACT_TRANSLATIONS_VI,
  BOOK456_ARTIFACT_PAGE,
  BOOK456_ARTIFACT_TRANSLATIONS_VI,
  BOOK456_SCHEMA_A_PAGE,
  BOOK456_SCHEMA_A_TRANSLATIONS_VI,
  BOOK456_SCHEMA_B_PAGE,
  BOOK456_SCHEMA_B_TRANSLATIONS_VI,
  KOREAN_GENERAL_UNIT1_DOCUMENT,
  KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI,
  TOPIK_RECIPE_SAMPLE_DOCUMENT,
  TOPIK_RECIPE_SAMPLE_TRANSLATIONS_VI,
  TOPIK_RECIPE_SHOWCASE_DOCUMENT,
  TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI,
} from '@memox/ebook-templates/dev-fixtures'
import type { EbookUiControls } from '@memox/ebook-templates/renderer'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '@memox/ebook-templates/schema'

import { EbookShadcnButton, EbookShadcnInput, EbookShadcnTextarea } from './ebook-lab-controls'

export const LAB_SHADCN_CONTROLS: EbookUiControls = {
  Button: EbookShadcnButton,
  Input: EbookShadcnInput,
  Textarea: EbookShadcnTextarea,
}

export type LabAccent = 'primary' | 'secondary' | 'tertiary' | 'quaternary'

export interface LabMediaMetaEntry {
  width?: number
  height?: number
  altByLang: Readonly<Record<string, string>>
}

export interface ExternalLabBundle {
  label: string
  document: EbookChapterDocument
  translationsByLang: Readonly<Record<string, Readonly<Record<string, string>>>>
  mediaMetaBySlot: Readonly<Record<string, LabMediaMetaEntry>>
  mediaUrlBySlot: Readonly<Record<string, string>>
}

export const LAB_ACCENTS: ReadonlyArray<{ value: LabAccent; label: string }> = [
  { value: 'primary', label: 'Cụm màu 1' },
  { value: 'secondary', label: 'Cụm màu 2' },
  { value: 'tertiary', label: 'Cụm màu 3' },
  { value: 'quaternary', label: 'Cụm màu 4' },
]

export const LAB_MEDIA: Readonly<Record<string, string>> = { 'b1-fam-father': '/icons/icon-192.png' }

const LAB_MESSAGES: Readonly<Record<string, string>> = {
  'ebook.chapter.badgePrefix': 'BÀI',
  'ebook.example.defaultLabel': '<Mẫu>',
  'ebook.tip.badge': 'TIPS',
  'ebook.audio.play': 'Nghe',
  'ebook.audio.playing': 'Đang phát',
  'ebook.audio.comingSoon': 'Âm thanh phần này đang được bổ sung.',
  'ebook.drill.showSample': 'Xem câu mẫu',
  'ebook.drill.hideSample': 'Ẩn câu mẫu',
  'ebook.drill.label': 'Luyện nói',
  'ebook.custom.fallbackTitle': 'Chế độ đọc dự phòng',
  'ebook.exercise.check': 'Kiểm tra',
  'ebook.exercise.reset': 'Làm lại',
  'ebook.exercise.resetConfirmPrompt': 'Đặt lại {count} câu đã làm?',
  'ebook.exercise.resetConfirmAction': 'Đặt lại',
  'ebook.exercise.resetCancelAction': 'Huỷ',
  'ebook.exercise.givenLabel': 'Câu mẫu',
  'ebook.exercise.showTranslation': 'Hiện bản dịch',
  'ebook.exercise.hideTranslation': 'Ẩn bản dịch',
  'ebook.exercise.showAnswers': 'Xem đáp án',
  'ebook.exercise.answersRevealed': 'Đã hiện đáp án của {count} câu.',
  'ebook.exercise.answerPrefix': 'Đáp án',
  'ebook.exercise.spacingNote': 'Cách viết trong sách',
  'ebook.exercise.correctOptionMark': 'Đáp án đúng',
  'ebook.exercise.statusSummary': 'Đúng {correct}/{total} câu.',
  'ebook.exercise.statusIncorrectList': 'Câu {items} chưa đúng.',
  'ebook.match.pairedAnnouncement': 'Đã nối {left} với {right}.',
  'ebook.match.unpairedAnnouncement': 'Đã bỏ nối {left}.',
  'ebook.match.promptSelectRight': 'Đã chọn {left}. Chọn mục tương ứng ở cột phải.',
  'ebook.match.promptSelectLeft': 'Đã chọn {right}. Chọn mục tương ứng ở cột trái.',
  'ebook.table.scrollHint': 'Cuộn ngang để xem thêm cột',
  'ebook.exercise.outdated': 'Bài tập đã cập nhật phiên bản mới',
  'ebook.grade.correct': 'Đúng',
  'ebook.grade.incorrect': 'Chưa đúng',
  'ebook.grade.draft': 'Đã lưu nháp',
  'ebook.grade.unavailable_media': 'Thiếu media ngoại tuyến',
  'ebook.write.replay': 'Nghe lại',
  'ebook.write.cueChips': 'Vận dụng',
  'ebook.write.countMax': '{count} / {max}',
  'ebook.write.countMin': '{count} / tối thiểu {min}',
  'ebook.write.countRange': '{count} / {max} (tối thiểu {min})',
  'ebook.write.lengthUnder': 'Chưa đủ {min} ký tự',
  'ebook.write.lengthWithin': 'Độ dài đã đạt yêu cầu',
  'ebook.write.lengthOver': 'Vượt quá {max} ký tự',
  'ebook.chart.label': 'Biểu đồ',
  'ebook.chart.category': 'Hạng mục',
  'ebook.studyGuide.hide': 'Ẩn hướng dẫn để tự làm',
  'ebook.studyGuide.show': 'Hiện hướng dẫn',
  'ebook.studyGuide.hiddenHint': 'Bấm Hiện hướng dẫn để đối chiếu lời giải.',
  'ebook.studyGuide.afterCheckHint': 'Hoàn thành bài làm và bấm Kiểm tra để xem lời giải.',
}

export function formatLabMessage(key: string, values?: Record<string, string | number>): string {
  if (key === 'ebook.exercise.score' && values) return `Đúng ${values.correct}/${values.total} câu`
  if (key === 'ebook.chart.unit' && values) return `Đơn vị: ${values.unit}`
  if (key === 'ebook.exercise.unavailableMedia' && values) return `${values.count} câu tạm chưa chấm do thiếu media`
  const template = LAB_MESSAGES[key] ?? key
  if (!values) return template
  return template.replace(/\{(\w+)\}/g, (token: string, name: string) => (name in values ? String(values[name]) : token))
}

const BOOK3_LAB_DOCUMENT = {
  ...KOREAN_GENERAL_UNIT1_DOCUMENT,
  pages: [...KOREAN_GENERAL_UNIT1_DOCUMENT.pages, BOOK3_ARTIFACT_PAGE, BOOK456_SCHEMA_A_PAGE, BOOK456_SCHEMA_B_PAGE],
}

const BOOK3_LAB_TRANSLATIONS = {
  ...KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI,
  ...BOOK3_ARTIFACT_TRANSLATIONS_VI,
  ...BOOK456_SCHEMA_A_TRANSLATIONS_VI,
  ...BOOK456_SCHEMA_B_TRANSLATIONS_VI,
}

const BOOK456_LAB_DOCUMENT = {
  ...KOREAN_GENERAL_UNIT1_DOCUMENT,
  pages: [...KOREAN_GENERAL_UNIT1_DOCUMENT.pages, BOOK3_ARTIFACT_PAGE, BOOK456_SCHEMA_A_PAGE, BOOK456_SCHEMA_B_PAGE, BOOK456_ARTIFACT_PAGE],
}

const BOOK456_LAB_TRANSLATIONS = { ...BOOK3_LAB_TRANSLATIONS, ...BOOK456_ARTIFACT_TRANSLATIONS_VI }

export const LAB_CONTENT: Readonly<
  Record<string, { document: typeof KOREAN_GENERAL_UNIT1_DOCUMENT; translations: Readonly<Record<string, string>> }>
> = {
  'korean-general/book-3': { document: BOOK3_LAB_DOCUMENT, translations: BOOK3_LAB_TRANSLATIONS },
  'korean-general/book-4': { document: BOOK456_LAB_DOCUMENT, translations: BOOK456_LAB_TRANSLATIONS },
  'korean-general/book-5': { document: BOOK456_LAB_DOCUMENT, translations: BOOK456_LAB_TRANSLATIONS },
  'korean-general/book-6': { document: BOOK456_LAB_DOCUMENT, translations: BOOK456_LAB_TRANSLATIONS },
  'topik/topik-2-recipe': {
    document: {
      ...TOPIK_RECIPE_SHOWCASE_DOCUMENT,
      pages: [
        ...TOPIK_RECIPE_SHOWCASE_DOCUMENT.pages,
        ...TOPIK_RECIPE_SAMPLE_DOCUMENT.pages.map((page, idx) => ({
          ...page,
          pageOrder: TOPIK_RECIPE_SHOWCASE_DOCUMENT.pages.length + idx + 1,
        })),
      ],
    },
    translations: {
      ...TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI,
      ...TOPIK_RECIPE_SAMPLE_TRANSLATIONS_VI,
    },
  },
}

function unquoteYaml(raw: string): string {
  const trimmed = raw.trim()
  if ((trimmed.startsWith("'") && trimmed.endsWith("'")) || (trimmed.startsWith('"') && trimmed.endsWith('"'))) {
    return trimmed.slice(1, -1).replace(/''/g, "'")
  }
  return trimmed
}

function parseArtManifestYaml(text: string): Record<string, LabMediaMetaEntry> {
  const out: Record<string, LabMediaMetaEntry> = {}
  let currentSlot: string | null = null
  let inAlt = false
  let width: number | undefined
  let height: number | undefined
  let altByLang: Record<string, string> = {}

  const flush = () => {
    if (currentSlot !== null) {
      out[currentSlot] = { width, height, altByLang }
    }
  }

  for (const rawLine of text.split(/\r?\n/)) {
    const slotMatch = /^\s*-\s+slot_key:\s*(.+)$/.exec(rawLine)
    if (slotMatch !== null) {
      flush()
      currentSlot = unquoteYaml(slotMatch[1]!)
      width = undefined
      height = undefined
      altByLang = {}
      inAlt = false
      continue
    }
    if (currentSlot === null) continue
    const widthMatch = /^ {4}width:\s*(\d+)\s*$/.exec(rawLine)
    if (widthMatch !== null) {
      width = Number(widthMatch[1])
      inAlt = false
      continue
    }
    const heightMatch = /^ {4}height:\s*(\d+)\s*$/.exec(rawLine)
    if (heightMatch !== null) {
      height = Number(heightMatch[1])
      inAlt = false
      continue
    }
    if (/^ {4}alt:\s*$/.test(rawLine)) {
      inAlt = true
      continue
    }
    if (inAlt) {
      const langMatch = /^ {6}(ko|en|vi):\s*(.+)$/.exec(rawLine)
      if (langMatch !== null) {
        altByLang[langMatch[1]!] = unquoteYaml(langMatch[2]!)
        continue
      }
      if (/^ {0,4}\S/.test(rawLine)) {
        inAlt = false
      }
    }
  }
  flush()
  return out
}

const IMAGE_FILE_RE = /\.(?:webp|png|jpe?g|avif|gif|svg)$/i

function imageSlotKeyOf(fileName: string): string {
  const base = fileName.replace(/^.*[/\\]/, '')
  return base.replace(IMAGE_FILE_RE, '')
}

export function revokeExternalBundleUrls(bundle: ExternalLabBundle | null): void {
  if (bundle === null) return
  for (const url of Object.values(bundle.mediaUrlBySlot)) {
    URL.revokeObjectURL(url)
  }
}

export function mergeExternalLabImages(
  current: ExternalLabBundle,
  files: readonly File[],
): { bundle: ExternalLabBundle; addedCount: number } {
  const nextUrls: Record<string, string> = { ...current.mediaUrlBySlot }
  let addedCount = 0
  for (const file of files) {
    if (!IMAGE_FILE_RE.test(file.name)) continue
    const slotKey = imageSlotKeyOf(file.name)
    if (slotKey.length === 0) continue
    if (nextUrls[slotKey] !== undefined) {
      URL.revokeObjectURL(nextUrls[slotKey])
    }
    nextUrls[slotKey] = URL.createObjectURL(file)
    addedCount += 1
  }
  if (addedCount === 0) return { bundle: current, addedCount: 0 }
  return { bundle: { ...current, mediaUrlBySlot: nextUrls }, addedCount }
}

export async function parseExternalLabFiles(
  files: readonly File[],
): Promise<{ bundle: ExternalLabBundle | null; errors: string[] }> {
  let nextDoc: EbookChapterDocument | null = null
  let nextLabel = ''
  const nextTranslations: Record<string, Readonly<Record<string, string>>> = {}
  let nextMediaMeta: Record<string, LabMediaMetaEntry> = {}
  const nextMediaUrls: Record<string, string> = {}
  const errors: string[] = []
  for (const file of files) {
    if (IMAGE_FILE_RE.test(file.name)) {
      const slotKey = imageSlotKeyOf(file.name)
      if (slotKey.length > 0) {
        if (nextMediaUrls[slotKey] !== undefined) {
          URL.revokeObjectURL(nextMediaUrls[slotKey])
        }
        nextMediaUrls[slotKey] = URL.createObjectURL(file)
      }
      continue
    }
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '')
      if (/\.ya?ml$/i.test(file.name)) {
        nextMediaMeta = { ...nextMediaMeta, ...parseArtManifestYaml(text) }
        continue
      }
      const parsed: unknown = JSON.parse(text)
      const langMatch = /\.([a-z]{2,8})\.translations\.json$/i.exec(file.name)
      if (langMatch !== null && parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
        nextTranslations[langMatch[1]!.toLowerCase()] = parsed as Record<string, string>
        continue
      }
      const docParsed = ebookChapterDocumentSchema.safeParse(parsed)
      if (docParsed.success) {
        nextDoc = docParsed.data
        nextLabel = file.name
      }
    } catch {
      errors.push(`Không đọc được tệp ${file.name}`)
    }
  }
  if (nextDoc === null) {
    for (const url of Object.values(nextMediaUrls)) URL.revokeObjectURL(url)
    return { bundle: null, errors }
  }
  const orderedLangs = Object.keys(nextTranslations).sort((a, b) => (a === 'en' ? -1 : b === 'en' ? 1 : a.localeCompare(b)))
  const orderedMap: Record<string, Readonly<Record<string, string>>> = {}
  for (const lang of orderedLangs) orderedMap[lang] = nextTranslations[lang]!
  return {
    bundle: {
      label: nextLabel,
      document: nextDoc,
      translationsByLang: orderedMap,
      mediaMetaBySlot: nextMediaMeta,
      mediaUrlBySlot: nextMediaUrls,
    },
    errors,
  }
}
