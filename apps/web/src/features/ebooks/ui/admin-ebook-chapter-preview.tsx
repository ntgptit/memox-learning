import {
  EbookChapterRenderer,
  type EbookRuntimeHost,
  type EbookVolumeDefinition,
} from '@memox/ebook-templates/renderer'
import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { CheckCircle2Icon, MonitorIcon, SmartphoneIcon, UploadIcon } from 'lucide-react'
import { useState } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { readerThemeProps } from '@/shared/lib/reader-theme'
import { cn } from '@/shared/lib/utils'
import { FileField, SectionSurface } from '@/shared/ui'

import type { ChapterValidationIssue, ChapterValidationResult, ChapterValidationWarning } from '../domain/chapter-validation'
import type { AdminMediaAssetStatus } from '../domain/ebook-admin-models'

export function AdminChapterValidationCard({
  validation,
  candidateHash,
  hasUnsavedChanges,
}: {
  validation: ChapterValidationResult
  candidateHash: string
  hasUnsavedChanges: boolean
}) {
  const t = useT()

  const formatIssue = (issue: ChapterValidationIssue): string => {
    switch (issue.kind) {
      case 'json_invalid':
        return t('ebooks.admin.chapter.issue.jsonInvalid', { detail: issue.detail })
      case 'translation_json_invalid':
        return t('ebooks.admin.chapter.issue.translationJsonInvalid', { lang: issue.lang })
      case 'schema_error':
        return t('ebooks.admin.chapter.issue.schema', { path: issue.path, detail: issue.detail })
      case 'template_mismatch':
        return t('ebooks.admin.chapter.issue.templateMismatch', { actual: issue.actual, expected: issue.expected })
      case 'vietnamese_leak':
        return t('ebooks.admin.chapter.issue.vietnameseLeak', { path: issue.path, text: issue.text })
      case 'exercise_version_violation':
        return t('ebooks.admin.chapter.issue.exerciseVersion', {
          blockId: issue.violation.blockId,
          reason: issue.violation.reason,
          nextVersion: issue.violation.nextVersion,
          previousVersion: issue.violation.previousVersion,
        })
      case 'custom_payload_unregistered':
        return t('ebooks.admin.chapter.issue.customUnregistered', {
          blockId: issue.blockId,
          customTypeId: issue.customTypeId,
          payloadVersion: issue.payloadVersion,
        })
      case 'custom_payload_invalid':
        return t('ebooks.admin.chapter.issue.customInvalid', { blockId: issue.blockId, customTypeId: issue.customTypeId, detail: issue.detail })
      case 'reused_deleted_id':
        return t('ebooks.admin.chapter.issue.reusedDeletedId', { id: issue.id })
      case 'translation_key_malformed':
        return t('ebooks.admin.chapter.issue.translationKeyMalformed', { lang: issue.lang, keys: issue.keys })
      case 'translation_source_missing':
        return t('ebooks.admin.chapter.issue.translationSourceMissing', { lang: issue.lang, keys: issue.keys })
      case 'translation_source_language_hidden':
        return t('ebooks.admin.chapter.issue.translationSourceLanguageHidden', { lang: issue.lang })
    }
  }

  const formatWarning = (warning: ChapterValidationWarning): string =>
    warning.kind === 'translation_key_missing'
      ? t('ebooks.admin.chapter.warning.translationKeyMissing', { lang: warning.lang, count: warning.count, keys: warning.keys })
      : t('ebooks.admin.chapter.warning.translationKeyUnexpected', { lang: warning.lang, count: warning.count, keys: warning.keys })

  return (
    <SectionSurface as="section" aria-labelledby="admin-chapter-validation" className="flex flex-col gap-3 p-4">
      <h2 id="admin-chapter-validation" className="type-heading text-foreground">
        {t('ebooks.admin.chapter.validationTitle')}
      </h2>
      {validation.issues.length > 0 ? (
        <Alert variant="destructive">
          <AlertTitle>{t('ebooks.admin.chapter.validationBlocked')}</AlertTitle>
          <AlertDescription>
            <ul className="flex flex-col gap-1 pt-1">
              {validation.issues.map((issue, index) => (
                <li key={`${issue.kind}-${String(index)}`}>{formatIssue(issue)}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="flex items-center gap-2 type-body text-foreground">
          <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <span>{t('ebooks.admin.chapter.validationOk')}</span>
        </div>
      )}
      {validation.warnings.length > 0 ? (
        <Alert data-validation-warnings>
          <AlertTitle>{t('ebooks.admin.chapter.warningsTitle')}</AlertTitle>
          <AlertDescription>
            <ul className="flex flex-col gap-1 pt-1">
              {validation.warnings.map((warning, index) => (
                <li key={`${warning.kind}-${warning.lang}-${String(index)}`}>{formatWarning(warning)}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}
      {validation.issues.length === 0 && hasUnsavedChanges ? (
        <p className="type-meta text-muted-foreground">{t('ebooks.admin.chapter.saveDraftBeforePublish')}</p>
      ) : null}
      <div className="flex flex-col gap-2">
        {candidateHash !== '' ? (
          <div title={candidateHash} data-candidate-hash={candidateHash} className="flex flex-wrap items-center gap-2 type-meta text-muted-foreground">
            <span>{t('ebooks.admin.chapter.hashLabel')}</span>
            <Badge variant="outline">{candidateHash.slice(0, 16)}</Badge>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <span className="type-meta text-muted-foreground">
            {validation.audioTrackSlots.length > 0
              ? t('ebooks.admin.chapter.audioSlotsSummary', { count: validation.audioTrackSlots.length })
              : t('ebooks.admin.chapter.noAudioSlots')}
          </span>
          {validation.audioTrackSlots.map((slot) => (
            <Badge key={slot.track_key} variant="outline">{slot.track_key}</Badge>
          ))}
        </div>
      </div>
    </SectionSurface>
  )
}

export interface AdminEbookChapterPreviewProps {
  document: EbookChapterDocument | null
  host: EbookRuntimeHost | null
  loadedVolume: EbookVolumeDefinition | null
  availableMediaAssetIds: ReadonlySet<string>
  previewMode: 'crafted' | 'reading'
  showTranslation: boolean
  onModeChange: (mode: 'crafted' | 'reading') => void
  onToggleTranslation: () => void
}

type PreviewViewport = 'desktop' | 'mobile'
type PreviewSurface = 'light' | 'dark' | 'sepia'

const SURFACE_PROPS = {
  light: { className: 'scheme-paper' },
  dark: { className: 'dark' },
  sepia: readerThemeProps('sepia'),
} as const satisfies Record<PreviewSurface, { className?: string }>

export function AdminEbookChapterPreview({
  document,
  host,
  loadedVolume,
  availableMediaAssetIds,
  previewMode,
  showTranslation,
  onModeChange,
  onToggleTranslation,
}: AdminEbookChapterPreviewProps) {
  const t = useT()
  const [viewport, setViewport] = useState<PreviewViewport>('desktop')
  const [surface, setSurface] = useState<PreviewSurface>('light')

  return (
    <section aria-labelledby="admin-chapter-preview" className="flex min-h-0 flex-col gap-4">
      <SectionSurface density="compact" className="flex flex-wrap items-center justify-between gap-2 p-3">
        <h2 id="admin-chapter-preview" className="type-label text-foreground">
          {t('ebooks.admin.chapter.previewSection')}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            aria-label={t('ebooks.admin.chapter.previewViewportLabel')}
            value={[viewport]}
            onValueChange={(next: string[]) => {
              const picked = next.at(-1)
              if (picked === 'mobile' || picked === 'desktop') setViewport(picked)
            }}
          >
            <ToggleGroupItem value="mobile">
              <SmartphoneIcon data-icon="inline-start" aria-hidden="true" />
              {t('ebooks.admin.chapter.viewportMobile')}
            </ToggleGroupItem>
            <ToggleGroupItem value="desktop">
              <MonitorIcon data-icon="inline-start" aria-hidden="true" />
              {t('ebooks.admin.chapter.viewportDesktop')}
            </ToggleGroupItem>
          </ToggleGroup>

          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            aria-label={t('ebooks.admin.chapter.previewSurfaceLabel')}
            value={[surface]}
            onValueChange={(next: string[]) => {
              const picked = next.at(-1)
              if (picked === 'light' || picked === 'dark' || picked === 'sepia') setSurface(picked)
            }}
          >
            {(['light', 'dark', 'sepia'] as const).map((nextSurface) => (
              <ToggleGroupItem key={nextSurface} value={nextSurface}>
                {t(`ebooks.reader.surface.${nextSurface}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            aria-label={t('ebooks.admin.chapter.previewSection')}
            value={[previewMode]}
            onValueChange={(next: string[]) => {
              const picked = next.at(-1)
              if (picked === 'crafted' || picked === 'reading') onModeChange(picked)
            }}
          >
            <ToggleGroupItem value="crafted">{t('ebooks.mode.crafted')}</ToggleGroupItem>
            <ToggleGroupItem value="reading">{t('ebooks.mode.reading')}</ToggleGroupItem>
          </ToggleGroup>

          <Toggle
            variant="outline"
            size="sm"
            pressed={showTranslation}
            onPressedChange={() => onToggleTranslation()}
          >
            {t(showTranslation ? 'ebooks.translation.on' : 'ebooks.translation.off')}
          </Toggle>
        </div>
      </SectionSurface>

      {document === null || host === null ? (
        <p className="type-meta text-muted-foreground">{t('ebooks.admin.chapter.previewInvalid')}</p>
      ) : (
        <div
          data-preview-frame=""
          data-preview-viewport={viewport}
          data-preview-surface={surface}
          {...SURFACE_PROPS[surface]}
          className={cn(
            'rounded-2xl border border-border bg-background p-4 text-foreground transition-colors',
            SURFACE_PROPS[surface].className,
            viewport === 'mobile' && 'mx-auto w-full max-w-90 shadow-card-rest',
          )}
        >
          <EbookChapterRenderer
            document={document}
            host={host}
            volume={loadedVolume}
            mode={previewMode}
            availableMediaAssetIds={availableMediaAssetIds}
          />
        </div>
      )}
    </section>
  )
}

export function AdminChapterMediaSection({
  mediaIds,
  mediaStatuses,
  uploading,
  busy,
  onUploadImages,
}: {
  mediaIds: readonly string[]
  mediaStatuses: Record<string, AdminMediaAssetStatus>
  uploading: boolean
  busy: boolean
  onUploadImages: (files: File[]) => void
}) {
  const t = useT()
  return (
    <SectionSurface as="section" aria-labelledby="admin-chapter-media" className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="admin-chapter-media" className="type-heading text-foreground">
          {t('ebooks.admin.chapter.mediaSection')}
        </h2>
        <FileField
          accept="image/png,image/jpeg,image/webp"
          multiple
          busy={uploading}
          disabled={busy}
          size="sm"
          name="hidden"
          label={t('ebooks.admin.chapter.uploadMedia')}
          icon={<UploadIcon data-icon="inline-start" aria-hidden="true" />}
          onFiles={onUploadImages}
        />
      </div>
      {mediaIds.length === 0 ? (
        <p className="type-meta text-muted-foreground">{t('ebooks.admin.chapter.mediaEmpty')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {mediaIds.map((id) => {
            const assetStatus = mediaStatuses[id] ?? 'missing'
            return (
              <li key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-tint px-3 py-2">
                <span className="break-all font-mono type-meta text-foreground">{id}</span>
                <Badge variant={assetStatus === 'published' ? 'accent' : assetStatus === 'draft' ? 'secondary' : 'outline'}>
                  {t(`ebooks.admin.chapter.mediaStatus.${assetStatus}`)}
                </Badge>
              </li>
            )
          })}
        </ul>
      )}
    </SectionSurface>
  )
}
