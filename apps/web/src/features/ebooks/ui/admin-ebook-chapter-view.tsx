import type { EbookRuntimeHost, EbookVolumeDefinition } from '@memox/ebook-templates/renderer'
import { BookOpenIcon, ChevronLeftIcon, SaveIcon, SendIcon, UploadIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { languageDisplayName } from '@/shared/lib/language-name'
import { ActionGroup, AdminPageShell, AppLink, ConfirmDialog, FileField, SectionSurface } from '@/shared/ui'

import type { ChapterValidationResult } from '../domain/chapter-validation'
import type { AdminChapterStudioData, AdminMediaAssetStatus } from '../domain/ebook-admin-models'

import { AdminChapterMediaSection, AdminChapterValidationCard, AdminEbookChapterPreview } from './admin-ebook-chapter-preview'

export interface AdminEbookChapterViewProps {
  status: 'loading' | 'ready' | 'notFound' | 'error'
  ebookId: string
  studio: AdminChapterStudioData | null
  documentText: string
  translationTexts: Record<string, string>
  selectedTranslationLang: string
  validation: ChapterValidationResult
  candidateHash: string
  hasUnsavedChanges: boolean
  mediaStatuses: Record<string, AdminMediaAssetStatus>
  uploadedMediaIds: readonly string[]
  host: EbookRuntimeHost | null
  loadedVolume: EbookVolumeDefinition | null
  availableMediaAssetIds: ReadonlySet<string>
  previewMode: 'crafted' | 'reading'
  showTranslation: boolean
  saving: boolean
  publishing: boolean
  uploading: boolean
  conflictError: boolean
  onDocumentTextChange: (value: string) => void
  onTranslationTextChange: (langKey: string, value: string) => void
  onSelectTranslationLang: (langKey: string) => void
  onPreviewModeChange: (mode: 'crafted' | 'reading') => void
  onToggleTranslation: () => void
  onUploadImages: (files: File[]) => void
  onSaveDraft: () => void
  onPublish: () => void
  onReload: () => void
}

function readJsonFile(files: File[], onText: (text: string) => void) {
  const file = files[0]
  if (file === undefined) return
  void file.text().then(onText)
}

export function AdminEbookChapterView(props: AdminEbookChapterViewProps) {
  const {
    status, ebookId, studio, documentText, translationTexts, selectedTranslationLang, validation, candidateHash, hasUnsavedChanges,
    mediaStatuses, uploadedMediaIds, host, loadedVolume, availableMediaAssetIds, previewMode, showTranslation, saving, publishing,
    uploading, conflictError, onDocumentTextChange, onTranslationTextChange, onSelectTranslationLang, onPreviewModeChange,
    onToggleTranslation, onUploadImages, onSaveDraft, onPublish, onReload,
  } = props
  const t = useT()
  const { locale } = useIntl()
  const ids = { source: useId(), lang: useId(), translation: useId() }
  const [confirmReloadOpen, setConfirmReloadOpen] = useState(false)

  if (status === 'loading') {
    return (
      <AdminPageShell measure="wide" density="compact">
        <Skeleton className="h-24" />
        <Skeleton className="h-96" />
      </AdminPageShell>
    )
  }

  if (status === 'error') {
    return (
      <AdminPageShell measure="wide" density="compact">
        <Alert variant="destructive">
          <AlertTitle>{t('ebooks.admin.title')}</AlertTitle>
          <AlertDescription>{t('ebooks.admin.loadError')}</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={onReload}>{t('ebooks.shelf.retry')}</Button>
          </AlertAction>
        </Alert>
      </AdminPageShell>
    )
  }

  if (status === 'notFound' || studio === null || studio.book === null || studio.chapter === null) {
    return (
      <AdminPageShell measure="wide" density="compact">
        <SectionSurface surface="outlined" className="py-10">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BookOpenIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{t('ebooks.admin.chapter.notFoundTitle')}</EmptyTitle>
              <EmptyDescription>{t('ebooks.admin.chapter.notFoundBody')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AppLink to="/admin/ebooks" className={buttonVariants({ variant: 'default', size: 'default' })}>
                {t('ebooks.admin.backToList')}
              </AppLink>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      </AdminPageShell>
    )
  }

  const { book, chapter, languages } = studio
  const languageItems = Object.keys(translationTexts).map((key) => {
    const found = languages.find((lang) => lang.code === key || String(lang.id) === key)
    return {
      value: key,
      label: found === undefined ? languageDisplayName(key, locale, key) : languageDisplayName(found.code, locale, found.name),
    }
  })

  const allMediaIds = [...new Set([...validation.mediaAssetIds, ...uploadedMediaIds])]
  const busy = saving || publishing || uploading
  const actionsBlocked = busy || loadedVolume === null
  const issueCount = validation.issues.length

  const previewPane = (
    <AdminEbookChapterPreview
      document={validation.document}
      host={host}
      loadedVolume={loadedVolume}
      availableMediaAssetIds={availableMediaAssetIds}
      previewMode={previewMode}
      showTranslation={showTranslation}
      onModeChange={onPreviewModeChange}
      onToggleTranslation={onToggleTranslation}
    />
  )

  return (
    <AdminPageShell measure="workbench" density="compact" className="lg:h-admin-workbench lg:overflow-hidden">
      <header data-part="ph" className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border bg-surface-raised px-4 py-2.5">
        <div className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-1">
          <AppLink
            to="/admin/ebooks/$ebookId"
            params={{ ebookId }}
            className="inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground"
          >
            <ChevronLeftIcon aria-hidden="true" className="size-4" />
            {t('ebooks.admin.backToBook')}
          </AppLink>
          <h1 data-free-name="" className="truncate type-heading text-foreground">{chapter.title}</h1>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Badge variant="secondary">{t('ebooks.detail.chapterNumber', { number: chapter.chapterNumber })}</Badge>
            <Badge variant="outline">{book.templateKey}</Badge>
            <Badge variant="outline">
              {chapter.publishedRevisionNumber !== null
                ? t('ebooks.admin.detail.publishedRev', { rev: chapter.publishedRevisionNumber })
                : t('ebooks.admin.detail.unpublished')}
            </Badge>
            {candidateHash !== '' ? (
              <Badge variant="outline" title={candidateHash} className="hidden font-mono xl:inline-flex">
                {candidateHash.slice(0, 12)}
              </Badge>
            ) : null}
          </div>
        </div>
        <ActionGroup>
          <Button type="button" size="sm" variant="outline" disabled={actionsBlocked || !validation.canSave} onClick={onSaveDraft}>
            {saving ? <Spinner data-icon="inline-start" /> : <SaveIcon data-icon="inline-start" aria-hidden="true" />}
            {t('ebooks.admin.chapter.saveDraft')}
          </Button>
          <Button type="button" size="sm" disabled={actionsBlocked || !validation.canPublish || hasUnsavedChanges} onClick={onPublish}>
            {publishing ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" aria-hidden="true" />}
            {t('ebooks.admin.chapter.publish')}
          </Button>
        </ActionGroup>
      </header>

      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 lg:grid-cols-12 lg:overflow-hidden">
        <div className="@container flex min-h-0 min-w-0 flex-col gap-3 border-border p-4 lg:col-span-6 lg:overflow-y-auto lg:border-r">
          {conflictError ? (
            <Alert variant="destructive">
              <AlertTitle>{t('ebooks.admin.chapter.conflictTitle')}</AlertTitle>
              <AlertDescription>{t('ebooks.admin.chapter.conflictBody')}</AlertDescription>
              <AlertAction>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (hasUnsavedChanges) setConfirmReloadOpen(true)
                    else onReload()
                  }}
                >
                  {t('ebooks.admin.chapter.reload')}
                </Button>
              </AlertAction>
            </Alert>
          ) : null}

          <Tabs defaultValue="source" className="flex min-h-0 flex-1 flex-col gap-3">
            <TabsList className="w-full justify-start overflow-x-auto scrollbar-none lg:grid lg:grid-cols-3">
              <TabsTrigger value="source">{t('ebooks.admin.chapter.tabSource')}</TabsTrigger>
              <TabsTrigger value="translations">{t('ebooks.admin.chapter.tabTranslations')}</TabsTrigger>
              <TabsTrigger value="media">
                {t('ebooks.admin.chapter.tabMediaValidation')}
                {issueCount > 0 ? <Badge variant="destructive">{issueCount}</Badge> : null}
              </TabsTrigger>
              <TabsTrigger value="preview" className="lg:hidden">{t('ebooks.admin.chapter.previewSection')}</TabsTrigger>
            </TabsList>

            <TabsContent value="source" keepMounted className="flex min-h-0 flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="admin-chapter-source" className="type-label text-foreground">
                  {t('ebooks.admin.chapter.sourceSection')}
                </h2>
                <FileField
                  accept=".json,application/json"
                  size="sm"
                  name="hidden"
                  label={t('ebooks.admin.chapter.uploadSource')}
                  icon={<UploadIcon data-icon="inline-start" aria-hidden="true" />}
                  onFiles={(files) => readJsonFile(files, onDocumentTextChange)}
                />
              </div>
              <Field className="flex min-h-0 flex-1 flex-col">
                <FieldLabel htmlFor={ids.source} className="sr-only">{t('ebooks.admin.chapter.sourceSection')}</FieldLabel>
                <Textarea
                  id={ids.source}
                  rows={18}
                  value={documentText}
                  placeholder={t('ebooks.admin.chapter.sourcePlaceholder')}
                  onChange={(e) => onDocumentTextChange(e.target.value)}
                  className="min-h-64 flex-1 font-mono"
                />
              </Field>
            </TabsContent>

            <TabsContent value="translations" keepMounted className="flex min-h-0 flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="admin-chapter-translations" className="type-label text-foreground">
                  {t('ebooks.admin.chapter.translationsSection')}
                </h2>
                <FileField
                  accept=".json,application/json"
                  size="sm"
                  name="hidden"
                  label={t('ebooks.admin.chapter.uploadTranslation')}
                  icon={<UploadIcon data-icon="inline-start" aria-hidden="true" />}
                  onFiles={(files) => readJsonFile(files, (text) => onTranslationTextChange(selectedTranslationLang, text))}
                />
              </div>
              <Field>
                <FieldLabel htmlFor={ids.lang}>{t('ebooks.admin.chapter.translationLanguage')}</FieldLabel>
                <Select
                  items={languageItems}
                  value={selectedTranslationLang}
                  onValueChange={(next: string | null) => { if (next !== null) onSelectTranslationLang(next) }}
                >
                  <SelectTrigger id={ids.lang} size="sm" aria-label={t('ebooks.admin.chapter.translationLanguage')} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {languageItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field className="flex min-h-0 flex-1 flex-col">
                <FieldLabel htmlFor={ids.translation} className="sr-only">{t('ebooks.admin.chapter.translationsSection')}</FieldLabel>
                <Textarea
                  id={ids.translation}
                  rows={14}
                  value={translationTexts[selectedTranslationLang] ?? '{}'}
                  placeholder={t('ebooks.admin.chapter.translationPlaceholder')}
                  onChange={(e) => onTranslationTextChange(selectedTranslationLang, e.target.value)}
                  className="min-h-56 flex-1 font-mono"
                />
              </Field>
            </TabsContent>

            <TabsContent value="media" keepMounted className="flex flex-col gap-4">
              <AdminChapterValidationCard
                validation={validation}
                candidateHash={candidateHash}
                hasUnsavedChanges={hasUnsavedChanges}
              />
              <AdminChapterMediaSection
                mediaIds={allMediaIds}
                mediaStatuses={mediaStatuses}
                uploading={uploading}
                busy={busy}
                onUploadImages={onUploadImages}
              />
            </TabsContent>

            <TabsContent value="preview" keepMounted className="flex flex-col gap-4 lg:hidden">
              {previewPane}
            </TabsContent>
          </Tabs>
        </div>

        <div className="@container hidden min-h-0 min-w-0 flex-col bg-background p-4 lg:col-span-6 lg:flex lg:overflow-y-auto">
          {previewPane}
        </div>
      </div>
      <ConfirmDialog
        open={confirmReloadOpen}
        onOpenChange={setConfirmReloadOpen}
        title={t('ebooks.admin.chapter.reloadConfirmTitle')}
        description={t('ebooks.admin.chapter.reloadConfirmBody')}
        confirmLabel={t('ebooks.admin.chapter.reload')}
        cancelLabel={t('common.cancel')}
        destructive
        onConfirm={() => {
          setConfirmReloadOpen(false)
          onReload()
        }}
      />
    </AdminPageShell>
  )
}
