import { useId, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog, FileField } from '@/shared/ui'

import { buildMediaContext, initialEntityValue, NONE_CONTEXT_VALUE, type MediaContextEntity, type MediaUploadContext } from '../domain/media-context'
import { acceptOf, fileProblem, limitsInMb, type MediaRule } from '../domain/media-rules'

import { MediaContextSelectors } from './media-context-fields'

export { ReclassifyMediaDialog } from './media-context-fields'

export function MediaUploadDialog({
  rules,
  entities,
  defaultContext,
  pending,
  progress,
  onSubmit,
  onClose,
}: {
  rules: readonly MediaRule[]
  entities: readonly MediaContextEntity[]
  defaultContext: MediaUploadContext | null
  pending: boolean
  progress: { done: number; total: number } | null
  onSubmit: (files: readonly { file: File; name: string }[], context: MediaUploadContext | null) => void
  onClose: () => void
}) {
  const t = useT()
  const fileId = useId()
  const nameId = useId()
  const [files, setFiles] = useState<File[]>([])
  const [name, setName] = useState('')
  const [nameTouched, setNameTouched] = useState(false)
  const [tried, setTried] = useState(false)
  const [moduleValue, setModuleValue] = useState<string>(defaultContext?.module ?? NONE_CONTEXT_VALUE)
  const [entityValue, setEntityValue] = useState<string>(initialEntityValue(defaultContext))
  const firstProblem = files.map((item) => fileProblem(rules, item)).find((item) => item !== null) ?? null
  const fileError = firstProblem !== null ? t(`admin.media.problem.${firstProblem}`) : tried && files.length === 0 ? t('admin.media.problem.empty') : null
  const single = files.length <= 1
  const nameMissing = single && tried && name.trim() === ''
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    if (files.length === 0 || firstProblem !== null) {
      document.getElementById(fileId)?.focus()
      return
    }
    if (single && name.trim() === '') {
      document.getElementById(nameId)?.focus()
      return
    }
    const items = files.length === 1 ? [{ file: files[0] as File, name: name.trim() }] : files.map((file) => ({ file, name: file.name }))
    onSubmit(items, buildMediaContext(moduleValue, entityValue))
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t('admin.media.upload.title')}</DialogTitle>
          <DialogDescription>{t('admin.media.upload.dialogHint')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 min-w-0 flex-col gap-6">
          <DialogBody>
            <FieldGroup>
              <Field data-invalid={fileError !== null || undefined} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={fileId}>{t('admin.media.upload.file')}</FieldLabel>
                <FileField
                  id={fileId}
                  accept={acceptOf(rules)}
                  multiple
                  required
                  disabled={pending}
                  invalid={fileError !== null}
                  onFiles={(next) => {
                    if (next.length === 0) return
                    setFiles(next)
                    if (next.length === 1 && !nameTouched) setName(next[0]?.name ?? '')
                  }}
                />
                {fileError === null ? <FieldDescription>{t('admin.media.upload.hint', limitsInMb(rules))}</FieldDescription> : <FieldError>{fileError}</FieldError>}
              </Field>
              {single ? (
                <Field data-invalid={nameMissing || undefined} data-disabled={pending || undefined}>
                  <FieldLabel htmlFor={nameId}>{t('admin.content.name')}</FieldLabel>
                  <Input
                    id={nameId}
                    size="compact"
                    required
                    autoComplete="off"
                    value={name}
                    disabled={pending}
                    aria-invalid={nameMissing || undefined}
                    onChange={(event) => {
                      setNameTouched(true)
                      setName(event.target.value)
                    }}
                  />
                </Field>
              ) : (
                <p className="type-meta text-muted-foreground">{t('admin.media.upload.multiHint', { count: files.length })}</p>
              )}
              <MediaContextSelectors
                entities={entities}
                moduleValue={moduleValue}
                entityValue={entityValue}
                disabled={pending}
                onModuleChange={setModuleValue}
                onEntityChange={setEntityValue}
              />
            </FieldGroup>
          </DialogBody>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {progress !== null ? t('admin.media.upload.progress', progress) : t('admin.media.upload.confirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function BatchPublishMediaDialog({ count, pending, onConfirm, onClose }: { count: number; pending: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={t('admin.media.batchPublishTitle', { count })}
      description={t('admin.media.batchPublishBody', { count })}
      confirmLabel={t('admin.media.publish')}
      cancelLabel={t('common.cancel')}
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}

export function PublishMediaDialog({ name, published, pending, onConfirm, onClose }: { name: string; published: boolean; pending: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={t(published ? 'admin.media.unpublishTitle' : 'admin.media.publishTitle')}
      description={t(published ? 'admin.media.unpublishBody' : 'admin.media.publishBody', { name })}
      confirmLabel={t(published ? 'admin.media.unpublish' : 'admin.media.publish')}
      cancelLabel={t('common.cancel')}
      destructive={published}
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}

export function DeleteMediaDialog({ name, pending, onConfirm, onClose }: { name: string; pending: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={t('admin.media.deleteTitle')}
      description={t('admin.media.deleteBody', { name })}
      confirmLabel={t('admin.media.delete')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}
