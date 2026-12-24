import { CircleAlertIcon, CircleCheckIcon, CircleXIcon } from 'lucide-react'

import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import type { BookPublishReadiness } from '../domain/book-publish-readiness'
import type { AdminEbookAccessMode } from '../domain/ebook-admin-models'

type CheckLevel = 'ok' | 'warning' | 'blocked'

interface CheckItem {
  id: string
  level: CheckLevel
  title: string
  detail?: string
}

const LEVEL_ICONS = {
  ok: <CircleCheckIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />,
  warning: <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-foreground" />,
  blocked: <CircleXIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-destructive" />,
}

export function AdminEbookPublishDialog({
  title,
  accessMode,
  readiness,
  languageLabel,
  busy,
  onClose,
  onConfirm,
}: {
  title: string
  accessMode: AdminEbookAccessMode
  readiness: BookPublishReadiness
  languageLabel: (languageId: number) => string
  busy: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  const t = useT()
  const { publishedChapters, totalChapters, unpublishedChapterNumbers, publishedLanguageIds, totalAudio, missingAudio } = readiness

  const chapters: CheckItem =
    publishedChapters === 0
      ? { id: 'chapters', level: 'blocked', title: t('ebooks.admin.publish.noChapter'), detail: t('ebooks.admin.publish.noChapterHint') }
      : {
          id: 'chapters',
          level: unpublishedChapterNumbers.length > 0 ? 'warning' : 'ok',
          title: t('ebooks.admin.publish.chapters', { published: publishedChapters, total: totalChapters }),
          ...(unpublishedChapterNumbers.length > 0
            ? { detail: t('ebooks.admin.publish.chaptersHidden', { numbers: unpublishedChapterNumbers.join(', ') }) }
            : {}),
        }
  const languages: CheckItem =
    publishedLanguageIds.length === 0
      ? { id: 'languages', level: 'blocked', title: t('ebooks.admin.publish.noLanguage'), detail: t('ebooks.admin.publish.noLanguageHint') }
      : { id: 'languages', level: 'ok', title: t('ebooks.admin.publish.languages', { names: publishedLanguageIds.map(languageLabel).join(', ') }) }
  const checks: CheckItem[] = [chapters, languages]
  if (totalAudio > 0) {
    checks.push(
      missingAudio > 0
        ? { id: 'audio', level: 'warning', title: t('ebooks.admin.publish.audioMissing', { missing: missingAudio, total: totalAudio }), detail: t('ebooks.admin.publish.audioMissingHint') }
        : { id: 'audio', level: 'ok', title: t('ebooks.admin.publish.audioReady', { total: totalAudio }) },
    )
  }
  if (!readiness.seriesPublished) {
    checks.push({ id: 'series', level: 'warning', title: t('ebooks.admin.publish.seriesHidden'), detail: t('ebooks.admin.publish.seriesHiddenHint') })
  }
  if (accessMode !== 'public_authenticated') {
    checks.push({ id: 'access', level: 'warning', title: t('ebooks.admin.publish.accessLimited', { access: t(`ebooks.admin.access.${accessMode}`) }), detail: t('ebooks.admin.publish.accessLimitedHint') })
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !busy && onClose()}
      title={t('ebooks.admin.publish.title', { title })}
      description={t(readiness.canPublish ? 'ebooks.admin.publish.body' : 'ebooks.admin.publish.blockedBody')}
      confirmLabel={t('ebooks.admin.publish.action')}
      cancelLabel={t('common.cancel')}
      pending={busy}
      confirmDisabled={!readiness.canPublish}
      onConfirm={onConfirm}
    >
      <ul className="flex flex-col gap-3">
        {checks.map((check) => (
          <li key={check.id} data-check={check.level} className="flex items-start gap-3">
            {LEVEL_ICONS[check.level]}
            <div className="flex min-w-0 flex-col gap-1">
              <span className="type-item text-foreground">{check.title}</span>
              {check.detail === undefined ? null : <span className="type-meta text-muted-foreground">{check.detail}</span>}
            </div>
          </li>
        ))}
      </ul>
    </ConfirmDialog>
  )
}
