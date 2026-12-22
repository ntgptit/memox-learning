import { ArrowLeftIcon, RotateCcwIcon } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, AdminPageShell, AppLink, SectionSurface } from '@/shared/ui'

import type { PermissionGroup } from '../domain/role-cover'
import { validateRoleDraft, type RoleDraft, type RoleDraftErrors } from '../domain/role-form'
import { isSystemRole } from '../domain/role-permissions'

export type RoleFormStatus = 'loading' | 'error' | 'ready'
export type RoleFormBlock = 'forbidden' | 'notFound' | 'system' | 'notCovered'
export type RoleFormFailure = 'nameTaken' | 'forbidden' | 'failed'

export interface RoleFormViewProps {
  mode: 'create' | 'edit'
  status: RoleFormStatus
  block: RoleFormBlock | null
  roleName: string
  system: string | null
  initial: RoleDraft
  groups: readonly PermissionGroup[]
  pending: boolean
  failure: RoleFormFailure | null
  onEdit: () => void
  onSubmit: (draft: RoleDraft) => void
  onRetry: () => void
}

const BLOCK_LABEL: Readonly<Record<RoleFormBlock, MessageId>> = {
  forbidden: 'admin.roles.form.blocked.forbidden',
  notFound: 'admin.roles.form.blocked.notFound',
  system: 'admin.roles.form.blocked.system',
  notCovered: 'admin.roles.notCovered',
}

const FAILURE_LABEL: Readonly<Record<Exclude<RoleFormFailure, 'nameTaken'>, MessageId>> = {
  forbidden: 'admin.users.failed.forbidden',
  failed: 'admin.users.failed',
}

const ERROR_LABEL = {
  name: { required: 'admin.roles.form.error.nameRequired', tooLong: 'admin.roles.form.error.nameTooLong' },
  description: { tooLong: 'admin.roles.form.error.descriptionTooLong' },
  permissions: { required: 'admin.roles.form.error.permissionsRequired' },
} as const satisfies Record<keyof RoleDraftErrors, Record<string, MessageId>>

function BackLink() {
  const t = useT()
  return (
    <AppLink to="/admin/roles" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'self-start' })}>
      <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
      {t('admin.roles.form.back')}
    </AppLink>
  )
}

function SystemRoleNote({ system }: { system: string }) {
  const t = useT()
  return (
    <div className="flex flex-col gap-1">
      {isSystemRole(system) ? <p className="text-pretty type-body text-foreground">{t(`admin.roles.description.${system}`)}</p> : null}
      <p className="text-pretty type-meta text-muted-foreground">{t('admin.roles.form.systemNote')}</p>
      {system === 'teacher' ? <p className="text-pretty type-meta text-muted-foreground">{t('admin.roles.form.teacherNote')}</p> : null}
    </div>
  )
}

function RoleForm({ mode, system, initial, groups, pending, failure, onEdit, onSubmit }: Pick<RoleFormViewProps, 'mode' | 'system' | 'initial' | 'groups' | 'pending' | 'failure' | 'onEdit' | 'onSubmit'>) {
  const t = useT()
  const ids = { name: useId(), description: useId(), permission: useId() }
  const [draft, setDraft] = useState<RoleDraft>(initial)
  const [errors, setErrors] = useState<RoleDraftErrors>({})
  const change = (next: RoleDraft) => {
    setDraft(next)
    setErrors({})
    onEdit()
  }
  const toggle = (permission: string, on: boolean) => change({ ...draft, permissions: on ? [...draft.permissions, permission] : draft.permissions.filter((code) => code !== permission) })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = validateRoleDraft(draft)
    setErrors(found)
    if (Object.keys(found).length === 0) onSubmit(draft)
  }
  const nameError = errors.name !== undefined ? t(ERROR_LABEL.name[errors.name]) : failure === 'nameTaken' ? t('admin.roles.form.error.nameTaken') : null
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-12">
      {system === null ? (
        <FieldGroup>
          <Field data-invalid={nameError !== null || undefined}>
            <FieldLabel htmlFor={ids.name}>{t('admin.roles.form.name')}</FieldLabel>
            <Input id={ids.name} size="compact" value={draft.name} disabled={pending} aria-invalid={nameError !== null || undefined} onChange={(event) => change({ ...draft, name: event.target.value })} />
            {nameError === null ? null : <FieldError>{nameError}</FieldError>}
          </Field>
          <Field data-invalid={errors.description !== undefined || undefined}>
            <FieldLabel htmlFor={ids.description}>{t('admin.roles.form.description')}</FieldLabel>
            <Textarea id={ids.description} value={draft.description} disabled={pending} aria-invalid={errors.description !== undefined || undefined} onChange={(event) => change({ ...draft, description: event.target.value })} />
            {errors.description === undefined ? <FieldDescription>{t('admin.roles.form.descriptionHint')}</FieldDescription> : <FieldError>{t(ERROR_LABEL.description[errors.description])}</FieldError>}
          </Field>
        </FieldGroup>
      ) : (
        <SystemRoleNote system={system} />
      )}
      <FieldSet data-invalid={errors.permissions !== undefined || undefined}>
        <FieldLegend>{t('admin.roles.form.permissions')}</FieldLegend>
        <FieldDescription>{t('admin.roles.form.permissionsHint')}</FieldDescription>
        {errors.permissions === undefined ? null : <FieldError>{t(ERROR_LABEL.permissions[errors.permissions])}</FieldError>}
        <div className="flex flex-col gap-6">
          {groups.map((group) => (
            <div key={group.module} role="group" aria-labelledby={`${ids.permission}-${group.module}`} className="flex flex-col gap-3">
              <h2 id={`${ids.permission}-${group.module}`} className="type-item text-foreground">
                {t(`admin.roles.module.${group.module}` as MessageId)}
              </h2>
              {group.permissions.map((permission) => {
                const id = `${ids.permission}-${permission}`
                return (
                  <Field key={permission} orientation="horizontal" data-disabled={pending || undefined}>
                    <Checkbox id={id} checked={draft.permissions.includes(permission)} disabled={pending} onCheckedChange={(checked) => toggle(permission, checked === true)} />
                    <FieldContent>
                      <FieldLabel htmlFor={id} data-size="row" className="text-balance">
                        {t(`admin.roles.permission.${permission}`)}
                      </FieldLabel>
                    </FieldContent>
                  </Field>
                )
              })}
            </div>
          ))}
        </div>
      </FieldSet>
      {failure === null || failure === 'nameTaken' ? null : (
        <Alert variant="destructive">
          <AlertDescription>{t(FAILURE_LABEL[failure])}</AlertDescription>
        </Alert>
      )}
      <ActionGroup className="justify-end gap-2">
        <AppLink to="/admin/roles" className={buttonVariants({ variant: 'outline' })}>
          {t('common.cancel')}
        </AppLink>
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {t(mode === 'create' ? 'admin.roles.create' : 'admin.roles.form.save')}
        </Button>
      </ActionGroup>
    </form>
  )
}

export function RoleFormView(props: RoleFormViewProps) {
  const t = useT()
  const { mode, status, block, roleName } = props
  return (
    <AdminPageShell kind="detail" measure="form">
      <BackLink />
      <header data-part="ph" className="flex min-w-0 flex-col gap-1">
        <h1 data-free-name="" className="text-balance break-words type-title text-foreground md:max-lg:type-heading">
          {mode === 'create' ? t('admin.roles.create') : roleName === '' ? t('admin.roles.form.titleEditBare') : props.system !== null ? t('admin.roles.editPermissionsOf', { role: roleName }) : t('admin.roles.form.titleEdit', { role: roleName })}
        </h1>
      </header>
      {status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-4">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : status === 'error' ? (
        <Alert variant="destructive">
          <AlertTitle>{t('admin.roles.loadFailed')}</AlertTitle>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={props.onRetry}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : block !== null ? (
        <Alert>
          <AlertTitle>{t(BLOCK_LABEL[block])}</AlertTitle>
        </Alert>
      ) : (
        <SectionSurface>
          <RoleForm {...props} />
        </SectionSurface>
      )}
    </AdminPageShell>
  )
}
