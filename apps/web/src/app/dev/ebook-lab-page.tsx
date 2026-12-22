import {
  BOOK3_ARTIFACT_PAGE,
  BOOK3_ARTIFACT_TRANSLATIONS_VI,
  BOOK456_SCHEMA_A_PAGE,
  BOOK456_SCHEMA_A_TRANSLATIONS_VI,
  BOOK456_SCHEMA_B_PAGE,
  BOOK456_SCHEMA_B_TRANSLATIONS_VI,
  BOOK456_ARTIFACT_PAGE,
  BOOK456_ARTIFACT_TRANSLATIONS_VI,
  KOREAN_GENERAL_UNIT1_DOCUMENT,
  KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI,
  TOPIK_RECIPE_SAMPLE_DOCUMENT,
  TOPIK_RECIPE_SAMPLE_TRANSLATIONS_VI,
  TOPIK_RECIPE_SHOWCASE_DOCUMENT,
  TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI,
} from '@memox/ebook-templates/dev-fixtures'
import { listRegisteredVolumes, loadVolumeDefinition } from '@memox/ebook-templates/registry'
import {
  EbookChapterRenderer,
  type EbookAnswerState,
  type EbookAudioPlaybackState,
  type EbookRuntimeHost,
  type EbookUiControls,
  type EbookVolumeDefinition,
} from '@memox/ebook-templates/renderer'
import {
  ebookChapterDocumentSchema,
  type EbookAnswerValue,
  type EbookAudioCue,
  type EbookChapterDocument,
} from '@memox/ebook-templates/schema'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EbookReaderNotices } from '@/features/ebooks'
import { useToast } from '@/shared/hooks/use-toast'
import { ActionGroup, ConfirmDialog } from '@/shared/ui'

import { useLabBrokenNotice } from './ebook-lab-broken-notice'
import { EbookShadcnButton, EbookShadcnInput, EbookShadcnTextarea } from './ebook-lab-controls'

const LAB_MESSAGES: Readonly<Record<string, string>> = {
  'ebook.chapter.badgePrefix': 'BÀI',
  'ebook.example.defaultLabel': '<Mẫu>',
  'ebook.tip.badge': 'TIPS',
  'ebook.audio.play': 'Nghe',
  'ebook.audio.playing': 'Đang phát',
  'ebook.audio.comingSoon': 'Âm thanh phần này đang được bổ sung.',
  'ebook.drill.showSample': 'Xem câu mẫu',
  'ebook.drill.hideSample': 'Ẩn câu mẫu',
  'ebook.custom.fallbackTitle': 'Chế độ đọc dự phòng',
  'ebook.exercise.check': 'Kiểm tra',
  'ebook.exercise.reset': 'Làm lại',
  'ebook.exercise.givenLabel': 'Câu mẫu',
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

function formatLabMessage(key: string, values?: Record<string, string | number>): string {
  if (key === 'ebook.exercise.score' && values) return `Đúng ${values.correct}/${values.total} câu`
  if (key === 'ebook.chart.unit' && values) return `Đơn vị: ${values.unit}`
  if (key === 'ebook.exercise.unavailableMedia' && values) return `${values.count} câu tạm chưa chấm do thiếu media`
  const template = LAB_MESSAGES[key] ?? key
  if (!values) return template
  return template.replace(/\{(\w+)\}/g, (token: string, name: string) => (name in values ? String(values[name]) : token))
}

type LabAccent = 'primary' | 'secondary' | 'tertiary' | 'quaternary'

const LAB_ACCENTS: ReadonlyArray<{ value: LabAccent; label: string }> = [
  { value: 'primary', label: 'Cụm màu 1' },
  { value: 'secondary', label: 'Cụm màu 2' },
  { value: 'tertiary', label: 'Cụm màu 3' },
  { value: 'quaternary', label: 'Cụm màu 4' },
]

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

const LAB_CONTENT: Readonly<Record<string, { document: typeof KOREAN_GENERAL_UNIT1_DOCUMENT; translations: Readonly<Record<string, string>> }>> = {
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

const LAB_MEDIA: Readonly<Record<string, string>> = { 'b1-fam-father': '/icons/icon-192.png' }

const SHADCN_CONTROLS: EbookUiControls = {
  Button: EbookShadcnButton,
  Input: EbookShadcnInput,
  Textarea: EbookShadcnTextarea,
}

interface ExternalLabBundle {
  label: string
  document: EbookChapterDocument
  translationsByLang: Readonly<Record<string, Readonly<Record<string, string>>>>
}

export function EbookLabPage() {
  const toast = useToast()
  const volumes = listRegisteredVolumes()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [selectedKey, setSelectedKey] = useState<string>(volumes[0]?.templateKey ?? 'korean-general/book-1')
  const [loadedVolume, setLoadedVolume] = useState<EbookVolumeDefinition | null>(null)
  const [mode, setMode] = useState<'crafted' | 'reading'>('crafted')
  const [accent, setAccent] = useState<LabAccent>('primary')
  const [showTranslation, setShowTranslation] = useState(true)
  const [translationLang, setTranslationLang] = useState<string>('vi')
  const [externalBundle, setExternalBundle] = useState<ExternalLabBundle | null>(null)
  const [activePageId, setActivePageId] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<string, EbookAnswerState>>({})
  const [savedVocabKeys, setSavedVocabKeys] = useState<Set<string>>(() => new Set(['u1-v-kr', 'u1-v-vn']))
  const [audioState, setAudioState] = useState<EbookAudioPlaybackState>({ activeCueId: null, status: 'idle' })
  const [pendingResetBlockId, setPendingResetBlockId] = useState<string | null>(null)
  const brokenNotice = useLabBrokenNotice()
  const builtinDoc = LAB_CONTENT[selectedKey]?.document ?? KOREAN_GENERAL_UNIT1_DOCUMENT
  const builtinTranslations = LAB_CONTENT[selectedKey]?.translations ?? KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI
  const availableLangs = externalBundle !== null ? Object.keys(externalBundle.translationsByLang) : ['vi']
  const effectiveLang = availableLangs.includes(translationLang) ? translationLang : (availableLangs[0] ?? 'vi')
  const labDocument = brokenNotice?.document ?? externalBundle?.document ?? builtinDoc
  const labTranslations =
    externalBundle !== null
      ? (externalBundle.translationsByLang[effectiveLang] ?? {})
      : builtinTranslations
  const labSourceTranslations =
    externalBundle !== null ? externalBundle.translationsByLang : { vi: builtinTranslations }

  const handleLoadExternalFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files
    if (!fileList || fileList.length === 0) return
    const files = [...fileList]
    event.target.value = ''
    let nextDoc: EbookChapterDocument | null = null
    let nextLabel = ''
    const nextTranslations: Record<string, Readonly<Record<string, string>>> = {}
    for (const file of files) {
      try {
        const text = (await file.text()).replace(/^\uFEFF/, '')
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
        toast.add({ title: `Không đọc được tệp ${file.name}`, type: 'error' })
      }
    }
    if (nextDoc === null) {
      toast.add({ title: 'Không tìm thấy tệp *.document.json hợp lệ', type: 'error' })
      return
    }
    const orderedLangs = Object.keys(nextTranslations).sort((a, b) => (a === 'en' ? -1 : b === 'en' ? 1 : a.localeCompare(b)))
    const orderedMap: Record<string, Readonly<Record<string, string>>> = {}
    for (const lang of orderedLangs) orderedMap[lang] = nextTranslations[lang]!
    setExternalBundle({ label: nextLabel, document: nextDoc, translationsByLang: orderedMap })
    setSelectedKey(nextDoc.templateKey)
    setAccent(nextDoc.chapterAccent ?? 'primary')
    setTranslationLang(orderedLangs[0] ?? 'en')
    setActivePageId(null)
    setAnswers({})
  }

  useEffect(() => {
    let active = true
    void loadVolumeDefinition(selectedKey).then((definition) => {
      if (active) setLoadedVolume(definition)
    })
    return () => {
      active = false
    }
  }, [selectedKey])

  const handleAnswerChange = (ref: { blockId: string; itemId: string; exerciseVersion: number }, value: EbookAnswerValue) => {
    setAnswers((prev) => ({
      ...prev,
      [`${ref.blockId}:${ref.itemId}`]: { value, exerciseVersion: ref.exerciseVersion, checked: false },
    }))
  }

  const handleCheckBlock = (ref: { blockId: string; exerciseVersion: number }) => {
    setAnswers((prev) => {
      const next = { ...prev }
      for (const [key, entry] of Object.entries(next)) {
        if (key.startsWith(`${ref.blockId}:`)) {
          next[key] = { ...entry, checked: true }
        }
      }
      return next
    })
  }

  const confirmResetBlock = () => {
    if (pendingResetBlockId === null) return
    const targetPrefix = `${pendingResetBlockId}:`
    setAnswers((prev) => {
      const next: Record<string, EbookAnswerState> = {}
      for (const [key, entry] of Object.entries(prev)) {
        if (!key.startsWith(targetPrefix)) next[key] = entry
      }
      return next
    })
    setPendingResetBlockId(null)
  }

  const handlePlayAudio = (cue: EbookAudioCue) => {
    setAudioState((prev) =>
      prev.activeCueId === cue.cueId && prev.status === 'playing'
        ? { activeCueId: null, status: 'idle' }
        : { activeCueId: cue.cueId, status: 'playing' },
    )
  }

  const host: EbookRuntimeHost = {
    sessionContext: { ebookId: 'dev-pilot-book-1', chapterId: 'dev-pilot-unit-1', revisionId: 'dev-v0' },
    t: formatLabMessage,
    controls: SHADCN_CONTROLS,
    resolveMediaUrl: (assetId) => LAB_MEDIA[assetId] ?? null,
    resolveAudioTrackUrl: () => null,
    answers,
    onAnswerChange: handleAnswerChange,
    onCheckBlock: handleCheckBlock,
    onRequestResetBlock: ({ blockId }) => setPendingResetBlockId(blockId),
    savedVocabKeys,
    onOpenVocab: (entry) => {
      setSavedVocabKeys((prev) => {
        const next = new Set(prev)
        if (next.has(entry.vocabId)) next.delete(entry.vocabId)
        else next.add(entry.vocabId)
        return next
      })
    },
    onPlayAudio: handlePlayAudio,
    onAudioPending: () => {
      toast.add({ title: formatLabMessage('ebook.audio.comingSoon'), type: 'info' })
    },
    audioState,
    showTranslation,
    translationLang: effectiveLang,
    translations: labTranslations,
    sourceTranslations: labSourceTranslations,
  }

  const volumeItems = volumes.map((item) => ({ value: item.templateKey, label: item.templateKey }))
  const pageItems = [
    { value: '__all__', label: `Tất cả (${labDocument.pages.length} trang)` },
    ...labDocument.pages.map((page) => ({
      value: page.pageId,
      label: page.pageLabel || `Trang ${page.pageOrder}`,
    })),
  ]

  return (
    <main id="main-content" data-ebook-lab="" className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-6 md:py-10">
        <header className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="type-title">Ebook Template Lab</h1>
              <p className="type-meta text-muted-foreground">
                Pilot Bài 1 (Mức 1.5 Crafted Page Fidelity) · Dữ liệu tự biên soạn · Kiểm tra đa tập & chế độ đọc
              </p>
            </div>
            <Badge variant="secondary">{loadedVolume?.templateKey ?? 'fallback-reading'}</Badge>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              items={volumeItems}
              value={selectedKey}
              onValueChange={(next: string | null) => {
                if (next === null) return
                setSelectedKey(next)
                setActivePageId(null)
              }}
            >
              <SelectTrigger size="sm" aria-label="Chọn gói giao diện tập sách" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {volumeItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              items={pageItems}
              value={activePageId ?? '__all__'}
              onValueChange={(next: string | null) => {
                if (next === null || next === '__all__') setActivePageId(null)
                else setActivePageId(next)
              }}
            >
              <SelectTrigger size="sm" aria-label="Chọn trang xem trước" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {pageItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <ActionGroup>
            <Button size="sm" variant={mode === 'crafted' ? 'default' : 'outline'} onClick={() => setMode('crafted')}>
              Chế độ sách (Mức 1.5)
            </Button>
            <Button size="sm" variant={mode === 'reading' ? 'default' : 'outline'} onClick={() => setMode('reading')}>
              Chế độ đọc (Fallback)
            </Button>
            <Button size="sm" variant={showTranslation ? 'secondary' : 'outline'} onClick={() => setShowTranslation((prev) => !prev)}>
              {showTranslation ? `Đang bật dịch (${effectiveLang.toUpperCase()})` : `Đang ẩn dịch (${effectiveLang.toUpperCase()})`}
            </Button>
            {availableLangs.length > 1
              ? availableLangs.map((lang) => (
                  <Button
                    key={lang}
                    size="sm"
                    variant={effectiveLang === lang ? 'default' : 'outline'}
                    aria-pressed={effectiveLang === lang}
                    onClick={() => setTranslationLang(lang)}
                  >
                    {lang.toUpperCase()}
                  </Button>
                ))
              : null}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              multiple
              data-ebook-lab-file-input=""
              className="sr-only"
              onChange={(event) => {
                void handleLoadExternalFiles(event)
              }}
            />
            <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
              Nạp JSON ngoài git
            </Button>
            {externalBundle !== null ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setExternalBundle(null)
                  setTranslationLang('vi')
                  setActivePageId(null)
                  setAnswers({})
                }}
              >
                Về mẫu tích hợp ({externalBundle.label})
              </Button>
            ) : null}
          </ActionGroup>
          <ActionGroup>
            {LAB_ACCENTS.map((item) => (
              <Button
                key={item.value}
                size="sm"
                variant={accent === item.value ? 'default' : 'outline'}
                aria-pressed={accent === item.value}
                onClick={() => setAccent(item.value)}
              >
                {item.label}
              </Button>
            ))}
          </ActionGroup>
        </header>

        {brokenNotice !== null ? (
          <EbookReaderNotices templateOutdated={false} unsupportedBlockCount={brokenNotice.unsupported} brokenBlockCount={brokenNotice.broken} />
        ) : null}

        <EbookChapterRenderer
          document={{ ...labDocument, chapterAccent: accent }}
          host={host}
          volume={loadedVolume}
          mode={mode}
          activePageId={activePageId}
        />

        <ConfirmDialog
          open={pendingResetBlockId !== null}
          onOpenChange={(open) => {
            if (!open) setPendingResetBlockId(null)
          }}
          title="Đặt lại câu trả lời của mục này?"
          description="Toàn bộ đáp án đã nhập trong khối bài tập này sẽ bị xóa để bạn làm lại."
          confirmLabel="Đặt lại"
          cancelLabel="Huỷ"
          destructive
          onConfirm={confirmResetBlock}
        />
      </div>
    </main>
  )
}
