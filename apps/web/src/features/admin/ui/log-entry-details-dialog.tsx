import { CheckIcon, CopyIcon } from 'lucide-react'
import { useState } from 'react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { DataTableRowFacts, DataTableRowView } from '@/shared/ui'

import type { ClientLogRow } from '../data/client-log-reader'
import { deviceLabel } from '../domain/client-log-device'
import type { ClientLogLevel } from '../domain/client-log-filter'

export interface LogEntryDetailsDialogProps {
  viewing: ClientLogRow | null
  version: string | undefined
  when: (at: string) => string
  nav: { hasPrev: boolean; hasNext: boolean; goPrev: () => void; goNext: () => void; position: number; total: number }
  onClose: () => void
  onOnlyVersion: (version: string) => void
}

const LEVEL_WORD: Readonly<Record<ClientLogLevel, MessageId>> = {
  error: 'admin.logs.level.error',
  warn: 'admin.logs.level.warn',
  info: 'admin.logs.level.info',
}

function contextText(context: Record<string, unknown>, key: string): string | null {
  const value = context[key]
  return typeof value === 'string' && value !== '' ? value : null
}

export function LogEntryDetailsDialog({ viewing, version, when, nav, onClose, onOnlyVersion }: LogEntryDetailsDialogProps) {
  const t = useT()
  const { formatNumber } = useIntl()
  const [copyState, setCopyState] = useState<{ id: string; status: 'copied' | 'failed' } | null>(null)

  const copyJson = async (entry: ClientLogRow) => {
    if (typeof navigator === 'undefined' || navigator.clipboard?.writeText === undefined) {
      setCopyState({ id: entry.id, status: 'failed' })
      return
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(entry, null, 2))
      setCopyState({ id: entry.id, status: 'copied' })
    } catch {
      setCopyState({ id: entry.id, status: 'failed' })
    }
  }

  const copyStatus = viewing !== null && copyState?.id === viewing.id ? copyState.status : null
  const offline = viewing !== null && viewing.context.online === false

  return (
    <DataTableRowView
      open={viewing !== null}
      onOpenChange={(open) => !open && onClose()}
      title={viewing === null ? '' : t(LEVEL_WORD[viewing.level])}
      description={viewing === null ? undefined : when(viewing.occurredAt)}
      navigation={
        viewing === null
          ? undefined
          : {
              hasPrev: nav.hasPrev,
              hasNext: nav.hasNext,
              onPrev: nav.goPrev,
              onNext: nav.goNext,
              prevLabel: t('admin.logs.prevEntry'),
              nextLabel: t('admin.logs.nextEntry'),
              positionLabel: `${formatNumber(nav.position)} / ${formatNumber(nav.total)}`,
            }
      }
      headerAction={
        viewing === null ? undefined : (
          <Button type="button" variant="outline" size="sm" onClick={() => void copyJson(viewing)}>
            {copyStatus === 'copied' ? <CheckIcon data-icon="inline-start" aria-hidden="true" /> : <CopyIcon data-icon="inline-start" aria-hidden="true" />}
            {t(
              copyStatus === 'copied'
                ? 'admin.logs.copiedJson'
                : copyStatus === 'failed'
                  ? 'admin.logs.copyFailed'
                  : 'admin.logs.copyJson',
            )}
          </Button>
        )
      }
    >
      {viewing === null ? null : (
        <div className="flex flex-col gap-5">
          <DataTableRowFacts
            items={[
              { label: t('admin.logs.messageHeading'), value: viewing.message },
              { label: t('admin.logs.occurredHeading'), value: <span className="tabular-nums">{when(viewing.occurredAt)}</span> },
              { label: t('admin.logs.receivedHeading'), value: <span className="tabular-nums">{when(viewing.receivedAt)}</span> },
              ...(viewing.details === null
                ? []
                : [
                    {
                      label: t('admin.logs.detailsHeading'),
                      value: (
                        <span tabIndex={0} role="region" aria-label={t('admin.logs.detailsHeading')} className="block overflow-x-auto scrollbar-none rounded-2xl border border-border bg-muted p-3 font-mono type-meta whitespace-pre">
                          {viewing.details}
                        </span>
                      ),
                    },
                  ]),
              { label: t('admin.logs.loggerHeading'), value: viewing.logger },
              { label: t('admin.logs.deviceFilter'), value: deviceLabel(t, viewing.device) },
              { label: t('admin.logs.versionHeading'), value: viewing.appVersion ?? '—' },
              { label: t('admin.logs.pathHeading'), value: contextText(viewing.context, 'path') ?? '—' },
              { label: t('admin.logs.connectionHeading'), value: offline ? t('admin.logs.offline') : '—' },
            ]}
          />
          {viewing.appVersion === null || viewing.appVersion === version ? null : (
            <Button variant="outline" className="self-start" onClick={() => onOnlyVersion(viewing.appVersion ?? '')}>
              {t('admin.logs.onlyVersion', { version: viewing.appVersion })}
            </Button>
          )}
        </div>
      )}
    </DataTableRowView>
  )
}
