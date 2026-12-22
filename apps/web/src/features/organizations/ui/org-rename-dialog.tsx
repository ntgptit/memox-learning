import { useId, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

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
  const formId = useId()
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
    <ResponsiveOverlay open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('admin.orgs.rename.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('admin.orgs.rename.body')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={formId} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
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
          </form>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <ResponsiveOverlayClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
            <Button type="submit" form={formId} disabled={pending || !check.ok}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.orgs.rename.confirm')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
