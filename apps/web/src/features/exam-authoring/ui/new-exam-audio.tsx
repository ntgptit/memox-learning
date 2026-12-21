import { XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import type { MediaRef } from '@/features/media'
import { useT } from '@/shared/hooks/use-t'
import { FileField } from '@/shared/ui'

import type { AudioMatch } from '../domain/exam-templates'

export interface NewExamAudioProps {
  files: readonly MediaRef[]
  labels: readonly string[]
  match: AudioMatch
  unmatched: readonly string[]
  progress: { done: number; total: number } | null
  failure: string | null
  disabled: boolean
  onPick: (files: File[]) => void
  onRemove: (index: number) => void
  onMatch: (label: string, index: number) => void
}

export function NewExamAudio({ files, labels, match, unmatched, progress, failure, disabled, onPick, onRemove, onMatch }: NewExamAudioProps) {
  const t = useT()
  const items = files.map((file, index) => ({ value: String(index), label: file.name }))
  return (
    <FieldSet className="min-w-0 gap-3">
      <FieldLegend>{t('admin.exams.newFlow.audio.title')}</FieldLegend>
      <FieldDescription>{t('admin.exams.newFlow.audio.hint')}</FieldDescription>
      {files.length === 0 ? null : (
        <ul className="flex flex-col gap-2">
          {files.map((file, index) => (
            <li key={file.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-border py-1 pr-1 pl-4">
              <span className="min-w-0 flex-1 truncate type-body text-foreground">{file.name}</span>
              <Button variant="ghost" size="icon" aria-label={t('admin.exams.newFlow.audio.remove', { name: file.name })} disabled={disabled} onClick={() => onRemove(index)}>
                <XIcon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {progress !== null ? (
        <p role="status" className="flex items-center gap-3 type-meta text-muted-foreground">
          <Spinner aria-hidden="true" />
          {t('admin.exams.newFlow.audio.uploading')} {progress.done}/{progress.total}
        </p>
      ) : (
        <Field data-invalid={failure === null ? undefined : ''} className="min-w-0">
          <FieldLabel htmlFor="new-exam-audio">{files.length === 0 ? t('admin.exams.newFlow.audio.upload') : t('admin.exams.newFlow.audio.add')}</FieldLabel>
          <FileField id="new-exam-audio" accept="audio/*" multiple disabled={disabled} invalid={failure !== null} onFiles={onPick} />
          {failure === null ? null : <FieldError>{failure}</FieldError>}
        </Field>
      )}
      {files.length === 1 ? <p className="type-meta text-muted-foreground">{t('admin.exams.newFlow.audio.one')}</p> : null}
      {files.length > 1 && labels.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p className="type-item text-foreground">{t('admin.exams.newFlow.audio.match')}</p>
          <ul className="flex flex-col gap-3">
            {labels.map((label) => (
              <li key={label} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="w-28 shrink-0 type-body text-foreground">{t('admin.exams.newFlow.audio.matchGroup', { label })}</span>
                <Select items={items} value={match[label] === undefined ? null : String(match[label])} onValueChange={(value: string | null) => value !== null && onMatch(label, Number(value))} disabled={disabled}>
                  <SelectTrigger size="sm" aria-label={t('admin.exams.newFlow.audio.matchFile', { label })} className="min-w-0 flex-1">
                    <SelectValue placeholder={t('admin.exams.newFlow.audio.unmatchedPlaceholder')} />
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
              </li>
            ))}
          </ul>
          {unmatched.length === 0 ? null : <p className="type-meta text-muted-foreground">{t('admin.exams.newFlow.audio.unmatched', { count: unmatched.length })}</p>}
        </div>
      ) : null}
    </FieldSet>
  )
}
