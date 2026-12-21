import { useId, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

import { checkOrgName, ORG_NAME_MAX } from '../domain/org-name'

export interface OrgRenameDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentName: string
  pending: boolean
  onSubmit: (name: string) => void
}

export function OrgRenameDialog({ open, onOpenChange, currentName, pending, onSubmit }: OrgRenameDialogProps) {
  const t = useT()
  const nameId = useId()
  const [draft, setDraft] = useState(currentName)
  const check = checkOrgName(draft, currentName)
  const problem = !check.ok && check.problem !== 'unchanged' ? check.problem : null
  const error = problem === null ? null : t(problem === 'required' ? 'admin.orgs.rename.problem.required' : 'admin.orgs.rename.problem.tooLong', { max: ORG_NAME_MAX })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (check.ok) onSubmit(check.name)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t('admin.orgs.rename.title')}</DialogTitle>
          <DialogDescription>{t('admin.orgs.rename.body')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 min-w-0 flex-col gap-6">
          <DialogBody>
            <FieldGroup>
              <Field data-invalid={error === null ? undefined : true} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={nameId}>{t('admin.orgs.name')}</FieldLabel>
                <Input
                  id={nameId}
                  size="compact"
                  autoComplete="organization"
                  required
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  disabled={pending}
                  aria-invalid={error === null ? undefined : true}
                />
                {error === null ? <FieldDescription>{t('admin.orgs.rename.hint', { max: ORG_NAME_MAX })}</FieldDescription> : <FieldError>{error}</FieldError>}
              </Field>
            </FieldGroup>
          </DialogBody>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" disabled={pending || !check.ok}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.orgs.rename.confirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
