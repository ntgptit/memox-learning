import { useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { DataTableRowFacts, DataTableRowView } from '@/shared/ui'

import type { ClientLogIssue, ClientLogIssueStatusInput } from '../data/client-log-issues'
import { LOG_ISSUE_STATUSES, type LogIssueStatus } from '../domain/log-issue-table'

import { ISSUE_ENV_WORD, ISSUE_STATUS_WORD } from '../domain/log-issue-words'

export interface LogIssueDialogProps {
  issue: ClientLogIssue | null
  when: (at: string) => string
  onClose: () => void
  onSave: (input: ClientLogIssueStatusInput) => Promise<void>
}

function StatusForm({ issue, onSave }: { issue: ClientLogIssue; onSave: LogIssueDialogProps['onSave'] }) {
  const t = useT()
  const ids = { status: useId(), defect: useId(), version: useId(), note: useId() }
  const [status, setStatus] = useState<LogIssueStatus>(issue.status)
  const [defectId, setDefectId] = useState(issue.defectId ?? '')
  const [resolvedInVersion, setResolvedInVersion] = useState('')
  const [note, setNote] = useState(issue.note ?? '')
  const [saving, setSaving] = useState<'idle' | 'pending' | 'failed'>('idle')
  const items = LOG_ISSUE_STATUSES.map((value) => ({ value, label: t(ISSUE_STATUS_WORD[value]) }))
  const pending = saving === 'pending'
  const submit = async () => {
    setSaving('pending')
    try {
      await onSave({ fingerprint: issue.fingerprint, status, defectId, resolvedInVersion, note })
      setSaving('idle')
    } catch {
      setSaving('failed')
    }
  }
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <FieldGroup>
        <Field data-disabled={pending || undefined}>
          <FieldLabel htmlFor={ids.status}>{t('admin.logIssues.statusLabel')}</FieldLabel>
          <Select items={items} value={status} onValueChange={(next: LogIssueStatus | null) => next !== null && setStatus(next)} disabled={pending}>
            <SelectTrigger id={ids.status} size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {items.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field data-disabled={pending || undefined}>
          <FieldLabel htmlFor={ids.defect}>{t('admin.logIssues.defectLabel')}</FieldLabel>
          <Input id={ids.defect} size="compact" autoComplete="off" spellCheck={false} maxLength={120} value={defectId} onChange={(event) => setDefectId(event.target.value)} disabled={pending} />
        </Field>
        {status === 'resolved' ? (
          <Field data-disabled={pending || undefined}>
            <FieldLabel htmlFor={ids.version}>{t('admin.logIssues.versionLabel')}</FieldLabel>
            <Input id={ids.version} size="compact" autoComplete="off" spellCheck={false} maxLength={64} value={resolvedInVersion} onChange={(event) => setResolvedInVersion(event.target.value)} disabled={pending} />
          </Field>
        ) : null}
        <Field data-disabled={pending || undefined} data-invalid={saving === 'failed' || undefined}>
          <FieldLabel htmlFor={ids.note}>{t('admin.logIssues.noteLabel')}</FieldLabel>
          <Textarea id={ids.note} rows={2} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} disabled={pending} />
          {saving === 'failed' ? <FieldError>{t('admin.logIssues.saveFailed')}</FieldError> : null}
        </Field>
      </FieldGroup>
      <Button type="submit" className="self-start" disabled={pending}>
        {pending ? <Spinner data-icon="inline-start" aria-hidden="true" /> : null}
        {t('admin.logIssues.save')}
      </Button>
    </form>
  )
}

export function LogIssueDialog({ issue, when, onClose, onSave }: LogIssueDialogProps) {
  const t = useT()
  return (
    <DataTableRowView open={issue !== null} onOpenChange={(open) => !open && onClose()} title={issue === null ? '' : issue.logger} description={issue === null ? undefined : t(ISSUE_STATUS_WORD[issue.status])}>
      {issue === null ? null : (
        <div className="flex flex-col gap-6">
          <DataTableRowFacts
            items={[
              { label: t('admin.logIssues.sampleHeading'), value: issue.sampleMessage },
              ...(issue.sampleDetails === null
                ? []
                : [
                    {
                      label: t('admin.logs.detailsHeading'),
                      value: (
                        <span tabIndex={0} role="region" aria-label={t('admin.logs.detailsHeading')} className="block overflow-x-auto scrollbar-none rounded-2xl border border-border bg-muted p-3 font-mono type-meta whitespace-pre">
                          {issue.sampleDetails}
                        </span>
                      ),
                    },
                  ]),
              { label: t('admin.logIssues.patternHeading'), value: <span className="font-mono type-meta">{issue.pattern}</span> },
              { label: t('admin.logIssues.reachHeading'), value: t('admin.logIssues.reach', { sessions: issue.sessions, devices: issue.devices, owners: issue.owners }) },
              { label: t('admin.logIssues.firstSeen'), value: <span className="tabular-nums">{when(issue.firstSeen)}</span> },
              { label: t('admin.logs.lastHeading'), value: <span className="tabular-nums">{when(issue.lastSeen)}</span> },
              { label: t('admin.logIssues.versionsHeading'), value: issue.appVersions.length === 0 ? '—' : issue.appVersions.join(', ') },
              { label: t('admin.logIssues.envFilter'), value: issue.envs.map((env) => (ISSUE_ENV_WORD[env] === undefined ? env : t(ISSUE_ENV_WORD[env]))).join(', ') },
            ]}
          />
          <StatusForm key={`${issue.fingerprint}:${issue.status}`} issue={issue} onSave={onSave} />
        </div>
      )}
    </DataTableRowView>
  )
}
