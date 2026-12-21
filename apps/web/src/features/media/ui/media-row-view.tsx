import { ExternalLinkIcon, RotateCcwIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { formatBytes } from '@/shared/lib/format-bytes'
import { DataTableRowFacts, DataTableRowView } from '@/shared/ui'

import type { MediaAsset } from '../data/media-admin'
import { isKnownMediaUsageRole, type MediaAssetUsage, type MediaUsageRole } from '../domain/media-context'

const USAGE_ROLE_KEY = {
  exam_audio: 'admin.media.usageRoles.exam_audio',
  exam_version: 'admin.media.usageRoles.exam_version',
  group_media: 'admin.media.usageRoles.group_media',
  question_media: 'admin.media.usageRoles.question_media',
  option_media: 'admin.media.usageRoles.option_media',
  story_cover: 'admin.media.usageRoles.story_cover',
  story_paragraph: 'admin.media.usageRoles.story_paragraph',
} as const satisfies Record<MediaUsageRole, string>

export type UsagesReadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; rows: readonly MediaAssetUsage[] }

export function MediaRowView({
  asset,
  usages,
  onRetryUsages,
  onOpen,
  onClose,
}: {
  asset: MediaAsset
  usages: UsagesReadState
  onRetryUsages: () => void
  onOpen: () => void
  onClose: () => void
}) {
  const t = useT()
  const { formatDate } = useIntl()
  const moduleLabel = asset.module === null ? t('admin.media.modules.unclassified') : t(`admin.media.modules.${asset.module}`)
  return (
    <DataTableRowView open onOpenChange={(open) => !open && onClose()} title={asset.originalName}>
      <div className="flex flex-col gap-6">
        <DataTableRowFacts
          items={[
            { label: t('admin.media.moduleHeading'), value: moduleLabel },
            ...(asset.contextEntityLabel === null ? [] : [{ label: t('admin.media.entityHeading'), value: asset.contextEntityLabel }]),
            { label: t('admin.media.kindHeading'), value: t(`admin.media.kinds.${asset.kind}`) },
            { label: t('admin.media.sizeHeading'), value: formatBytes(asset.sizeBytes) },
            { label: t('admin.media.typeHeading'), value: asset.mimeType },
            { label: t('admin.content.state.heading'), value: t(asset.published ? 'admin.media.statusPublished' : 'admin.media.statusDraft') },
            { label: t('admin.users.createdAt'), value: formatDate(asset.createdAt, { dateStyle: 'medium' }) },
          ]}
        />
        <div className="flex flex-col gap-2">
          <h3 className="type-label text-foreground">{t('admin.media.usagesHeading')}</h3>
          {usages.status === 'loading' ? (
            <p role="status" className="type-meta text-muted-foreground">{t('common.loading')}</p>
          ) : usages.status === 'error' ? (
            <Alert variant="destructive">
              <AlertTitle>{t('admin.media.usagesFailed')}</AlertTitle>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={onRetryUsages}>
                  <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                  {t('common.retry')}
                </Button>
              </AlertAction>
            </Alert>
          ) : usages.rows.length === 0 ? (
            <p className="type-meta text-muted-foreground">{t('admin.media.usagesEmpty')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {usages.rows.map((usage) => (
                <li key={`${usage.module}-${usage.entityType}-${usage.entityId}-${usage.role}`} className="flex items-center justify-between gap-2 border-b border-border pb-2">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate type-item text-foreground">{usage.entityLabel}</span>
                    <span className="type-meta text-muted-foreground">
                      {[t(`admin.media.modules.${usage.module}`), isKnownMediaUsageRole(usage.role) ? t(USAGE_ROLE_KEY[usage.role]) : usage.role].join(' · ')}
                    </span>
                  </div>
                  <Badge variant={usage.usageState === 'published' ? 'success' : 'secondary'}>{t(`admin.media.usageStates.${usage.usageState}`)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Button variant="outline" className="self-start" onClick={onOpen}>
          <ExternalLinkIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.media.open')}
        </Button>
      </div>
    </DataTableRowView>
  )
}
