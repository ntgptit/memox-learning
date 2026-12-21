import { useId, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

import { buildMediaContext, encodeEntityFilter, initialEntityValue, MEDIA_MODULES, NONE_CONTEXT_VALUE, type MediaContextEntity, type MediaUploadContext } from '../domain/media-context'

export function MediaContextSelectors({
  entities,
  moduleValue,
  entityValue,
  disabled,
  onModuleChange,
  onEntityChange,
}: {
  entities: readonly MediaContextEntity[]
  moduleValue: string
  entityValue: string
  disabled: boolean
  onModuleChange: (next: string) => void
  onEntityChange: (next: string) => void
}) {
  const t = useT()
  const moduleId = useId()
  const entityId = useId()
  const moduleItems = [
    { value: NONE_CONTEXT_VALUE, label: t('admin.media.modules.unclassified') },
    ...MEDIA_MODULES.map((item) => ({ value: item, label: t(`admin.media.modules.${item}`) })),
  ]
  const matchingEntities = moduleValue === NONE_CONTEXT_VALUE || moduleValue === 'shared' ? [] : entities.filter((item) => item.module === moduleValue)
  const entityItems = [
    { value: NONE_CONTEXT_VALUE, label: t('admin.media.entityNone') },
    ...matchingEntities.map((item) => ({ value: encodeEntityFilter(item.entityType, item.entityId), label: item.label })),
  ]
  return (
    <>
      <Field data-disabled={disabled || undefined}>
        <FieldLabel htmlFor={moduleId}>{t('admin.media.moduleHeading')}</FieldLabel>
        <Select
          items={moduleItems}
          value={moduleValue}
          onValueChange={(next: string | null) => {
            if (next === null) return
            onModuleChange(next)
            onEntityChange(NONE_CONTEXT_VALUE)
          }}
          disabled={disabled}
        >
          <SelectTrigger id={moduleId} size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {moduleItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      {matchingEntities.length > 0 ? (
        <Field data-disabled={disabled || undefined}>
          <FieldLabel htmlFor={entityId}>{t('admin.media.entityHeading')}</FieldLabel>
          <Select items={entityItems} value={entityValue} onValueChange={(next: string | null) => next !== null && onEntityChange(next)} disabled={disabled}>
            <SelectTrigger id={entityId} size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {entityItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      ) : null}
    </>
  )
}

export function ReclassifyMediaDialog({
  name,
  initial,
  entities,
  pending,
  onSubmit,
  onClose,
}: {
  name: string
  initial: MediaUploadContext | null
  entities: readonly MediaContextEntity[]
  pending: boolean
  onSubmit: (context: MediaUploadContext | null) => void
  onClose: () => void
}) {
  const t = useT()
  const [moduleValue, setModuleValue] = useState<string>(initial?.module ?? NONE_CONTEXT_VALUE)
  const [entityValue, setEntityValue] = useState<string>(initialEntityValue(initial))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit(buildMediaContext(moduleValue, entityValue))
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t('admin.media.reclassify.title')}</DialogTitle>
          <DialogDescription>{t('admin.media.reclassify.description', { name })}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 min-w-0 flex-col gap-6">
          <DialogBody>
            <FieldGroup>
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
              {t('admin.settings.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
