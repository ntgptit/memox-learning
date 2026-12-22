import { useEffect, useRef, useState } from 'react'
import { ImagePlusIcon, XIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { useSingleMediaUpload, type MediaRef } from '@/features/media'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { FileField } from '@/shared/ui'

export interface MediaFieldProps {
  id: string
  label: string
  kind: 'audio' | 'image'
  space: 'system' | 'personal'
  value: MediaRef | null
  onChange: (value: MediaRef | null) => void
  disabled?: boolean
  compact?: boolean
  onPending?: (update: (count: number) => number) => void
  dropTarget?: 'question' | 'option'
}

const ACCEPT: Readonly<Record<MediaFieldProps['kind'], string>> = { audio: 'audio/*', image: 'image/*' }

export function MediaField({ id, label, kind, space, value, onChange, dropTarget, compact, onPending, disabled = false }: MediaFieldProps) {
  const t = useT()
  const intl = useIntl()
  const { uploading, sent, failure, upload, cancel } = useSingleMediaUpload(space, kind, onChange)
  useEffect(() => {
    if (!uploading || !onPending) return
    onPending((count) => count + 1)
    return () => onPending((count) => count - 1)
  }, [uploading, onPending])
  const field = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const available = !!dropTarget && kind === 'image' && !disabled && !uploading && !value
  useEffect(() => {
    if (!available) return
    const root = field.current?.closest('[role="dialog"]') ?? field.current
    if (!root) return
    function paste(event: Event) {
      if (!(event.target instanceof Element)) return
      const target = event.target.closest('[data-image-target]')
      if (target ? target !== field.current : dropTarget !== 'question') return
      const file = Array.from((event as ClipboardEvent).clipboardData?.files ?? []).find((item) => item.type.startsWith('image/'))
      if (!file) return
      event.preventDefault()
      event.stopPropagation()
      upload(file)
    }
    root.addEventListener('paste', paste, true)
    return () => root.removeEventListener('paste', paste, true)
  }, [available, dropTarget, upload])
  return (
    <Field ref={field} data-image-target={dropTarget} data-invalid={failure === null ? undefined : ''} className="min-w-0">
      <FieldLabel className={compact ? 'sr-only' : undefined} htmlFor={id}>{label}</FieldLabel>
      {value !== null ? (
        <div data-image-box="" className="flex min-w-0 items-center gap-2 rounded-2xl border border-border px-2 py-2">
          <span className="min-w-0 flex-1 truncate type-body text-foreground">{value.name}</span>
          <Button variant="ghost" size="icon-sm" aria-label={t('admin.exams.author.media.removeFrom', { label })} disabled={disabled} onClick={() => onChange(null)}>
            <XIcon aria-hidden="true" />
          </Button>
        </div>
      ) : uploading ? (
        <div role="status" className="flex flex-wrap items-center gap-2">
          <Spinner aria-hidden="true" />
          <span className="flex-1 type-meta text-muted-foreground">{t('admin.exams.author.media.uploadingPercent', { percent: intl.formatNumber(sent, { style: 'percent' }) })}</span>
          <Button variant="outline" size="sm" aria-label={t('admin.exams.author.media.cancelFor', { label })} onClick={cancel}>
            {t('common.cancel')}
          </Button>
        </div>
      ) : dropTarget ? (
        <div
          data-image-box=""
          className={cn('flex min-h-11 flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-dashed border-field-edge px-2 py-1', dragging && 'border-primary bg-accent')}
          title={t('admin.exams.author.question.dropImage')}
          onDragOver={(event) => {
            event.preventDefault()
            if (available) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            const image = Array.from(event.dataTransfer.files).find((file) => file.type.startsWith('image/'))
            if (available && image) upload(image)
          }}
        >
          <FileField
            id={id}
            accept={ACCEPT[kind]}
            disabled={disabled}
            invalid={failure !== null}
            name="hidden"
            size="sm"
            icon={<ImagePlusIcon data-icon="inline-start" aria-hidden="true" />}
            label={t('admin.exams.author.question.chooseImage')}
            aria-describedby={`${id}-hint`}
            onFiles={([file]) => file !== undefined && upload(file)}
          />
          <span id={`${id}-hint`} className={compact ? 'sr-only' : 'text-center type-meta text-muted-foreground'}>{t('admin.exams.author.question.dropImage')}</span>
        </div>
      ) : (
        <FileField id={id} accept={ACCEPT[kind]} disabled={disabled} invalid={failure !== null} onFiles={([file]) => file !== undefined && upload(file)} />
      )}
      {failure === null ? null : <FieldError>{failure}</FieldError>}
    </Field>
  )
}
