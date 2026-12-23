import { KOREAN_GENERAL_UNIT1_DOCUMENT, KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI } from '@memox/ebook-templates/dev-fixtures'
import { listRegisteredVolumes, loadVolumeDefinition } from '@memox/ebook-templates/registry'
import {
  EbookChapterRenderer,
  type EbookAnswerState,
  type EbookAudioPlaybackState,
  type EbookRuntimeHost,
  type EbookVolumeDefinition,
} from '@memox/ebook-templates/renderer'
import type { EbookAnswerValue, EbookAudioCue } from '@memox/ebook-templates/schema'
import { useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EbookReaderNotices } from '@/features/ebooks'
import { useToast } from '@/shared/hooks/use-toast'
import { ActionGroup, ConfirmDialog, FileField } from '@/shared/ui'

import { useLabBrokenNotice } from './ebook-lab-broken-notice'
import {
  formatLabMessage,
  LAB_ACCENTS,
  LAB_CONTENT,
  LAB_MEDIA,
  LAB_SHADCN_CONTROLS,
  mergeExternalLabImages,
  parseExternalLabFiles,
  revokeExternalBundleUrls,
  type ExternalLabBundle,
  type LabAccent,
} from './ebook-lab-loader'

export function EbookLabPage() {
  const toast = useToast()
  const volumes = listRegisteredVolumes()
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

  const applyBundle = (next: ExternalLabBundle | null) => {
    setExternalBundle((prev) => {
      revokeExternalBundleUrls(prev)
      return next
    })
  }

  const handleLoadExternalFiles = async (files: File[]) => {
    if (files.length === 0) return
    const { bundle, errors } = await parseExternalLabFiles(files)
    for (const msg of errors) toast.add({ title: msg, type: 'error' })
    if (bundle === null) {
      if (externalBundle !== null) {
        const merged = mergeExternalLabImages(externalBundle, files)
        if (merged.addedCount > 0) {
          setExternalBundle(merged.bundle)
          return
        }
      }
      toast.add({ title: 'Không tìm thấy tệp *.document.json hợp lệ', type: 'error' })
      return
    }
    const langs = Object.keys(bundle.translationsByLang)
    applyBundle(bundle)
    setSelectedKey(bundle.document.templateKey)
    setAccent(bundle.document.chapterAccent ?? 'primary')
    setTranslationLang(langs[0] ?? 'en')
    setActivePageId(null)
    setAnswers({})
  }

  useEffect(() => () => revokeExternalBundleUrls(externalBundle), [externalBundle])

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
    controls: LAB_SHADCN_CONTROLS,
    resolveMediaUrl: (assetId) => externalBundle?.mediaUrlBySlot[assetId] ?? LAB_MEDIA[assetId] ?? null,
    resolveMediaMeta: (assetId) => {
      const entry = externalBundle?.mediaMetaBySlot[assetId]
      if (!entry) return undefined
      return {
        width: entry.width,
        height: entry.height,
        alt: entry.altByLang[effectiveLang] ?? entry.altByLang.ko,
      }
    },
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
    uiLang: 'vi',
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
            <div className="relative overflow-hidden">
              <FileField
                id="ebook-lab-file-input"
                accept=".json,.yaml,.yml,.webp,.png,.jpg,.jpeg,.avif,.svg,application/json,image/*"
                multiple
                size="sm"
                name="hidden"
                label="Nạp JSON & tranh ngoài git"
                aria-label="Nạp JSON & tranh ngoài git"
                onFiles={(files) => {
                  void handleLoadExternalFiles(files)
                }}
              />
            </div>
            {externalBundle !== null ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  applyBundle(null)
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
