import { ChevronRightIcon, RotateCcwIcon, ShieldIcon, WifiOffIcon } from 'lucide-react'
import { useId, type FormEvent } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { leadingSyllable } from '@/shared/lib/leading-syllable'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, ClassTicket } from '@/shared/ui'

import { CLASS_STAGE_PILL, ClassStage } from './class-stage'

export interface JoinByLinkViewProps {
  token?: string
  status: 'loading' | 'error' | 'offline' | 'ready'
  onRetry: () => void
  savedName: string | null
  name: string
  onNameChange: (name: string) => void
  nameError: string | null
  formError: string | null
  pending: boolean
  onJoin: () => void
  onLater: () => void
}

function ticketStubOf(token?: string): string {
  const clean = (token ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  return clean.slice(0, 2) || 'MX'
}

function DisplayNamePreview({ displayName }: { displayName: string }) {
  const t = useT()
  const initials = leadingSyllable(displayName) || '?'
  return (
    <div data-part="preview" className="flex items-center gap-3 border-b border-border pb-4">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-pillar-class text-pillar-class-foreground type-label">
        {initials}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="type-meta text-muted-foreground">{t('class.link.previewLabel')}</span>
        <span data-free-name="" className="truncate type-item text-foreground">
          {displayName}
        </span>
      </div>
    </div>
  )
}

export function JoinByLinkView(props: JoinByLinkViewProps) {
  const t = useT()
  const nameId = useId()
  const { token, status, onRetry, savedName, name, onNameChange, nameError, formError, pending, onJoin, onLater } = props
  const previewName = savedName ?? name.trim()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onJoin()
  }
  return (
    <div className="flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16">
      <ClassStage part="band" labelledBy="join-link-title" bandClassName="px-4 pt-4 pb-12 md:px-10 md:pt-8 md:pb-16">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 text-left">
          <span className={cn(CLASS_STAGE_PILL, 'w-fit')}>{t('class.myClasses.title')}</span>
          <h1 id="join-link-title" data-part="h1" className="text-balance type-display text-foreground">
            {t('class.link.heading')}
          </h1>
          <p data-part="lead" className="type-lead text-muted-foreground">
            {t('class.link.lead')}
          </p>
        </div>
      </ClassStage>
      <div data-part="tk" aria-hidden="true" className="relative mx-auto -mt-8 w-full max-w-120 px-4 md:-mt-12">
        <ClassTicket
          ground="muted"
          code={ticketStubOf(token)}
          name={t('class.link.bar')}
          meta={t('class.link.ticketMeta')}
          task={
            <span className="flex items-center gap-2 text-object-muted-foreground type-meta">
              <ShieldIcon aria-hidden="true" className="size-4 shrink-0 text-pillar-class-foreground" />
              <span>{t('class.link.ticketTask')}</span>
            </span>
          }
        />
      </div>
      <div className="mx-auto flex w-full max-w-140 flex-col gap-6 px-4 pt-6">
        <div className="flex flex-col gap-5 rounded-4xl border border-border bg-surface-raised p-6 shadow-popover-elevated md:p-8">
          {status === 'loading' ? (
            <div aria-busy="true" className="flex flex-col gap-3">
              <p role="status" aria-label={t('common.loading')} className="sr-only type-meta">
                {t('common.loading')}
              </p>
              <Skeleton className="h-13" />
              <Skeleton className="h-12 w-40" />
            </div>
          ) : status === 'error' || status === 'offline' ? (
            <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
              {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
              <AlertTitle>{t(status === 'offline' ? 'class.myClasses.offlineTitle' : 'class.teach.errorTitle')}</AlertTitle>
              <AlertDescription>{t(status === 'offline' ? 'class.myClasses.offlineBody' : 'class.teach.errorBody')}</AlertDescription>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={onRetry}>
                  <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                  {t('common.retry')}
                </Button>
              </AlertAction>
            </Alert>
          ) : (
            <form noValidate onSubmit={submit} className="flex flex-col gap-5">
              {savedName !== null ? <p className="type-body text-foreground">{t('class.link.hasName', { name: savedName })}</p> : null}
              {previewName !== '' ? <DisplayNamePreview displayName={previewName} /> : null}
              {savedName === null ? (
                <FieldGroup>
                  <Field data-invalid={nameError === null ? undefined : true} data-disabled={pending || undefined}>
                    <FieldLabel htmlFor={nameId}>{t('class.join.name')}</FieldLabel>
                    <Input id={nameId} value={name} onChange={(event) => onNameChange(event.target.value)} autoComplete="nickname" required disabled={pending} aria-invalid={nameError === null ? undefined : true} />
                    {nameError === null ? <FieldDescription>{t('class.link.nameHint')}</FieldDescription> : <FieldError>{nameError}</FieldError>}
                  </Field>
                </FieldGroup>
              ) : null}
              {formError === null ? null : (
                <Alert variant="destructive">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
              <div className="flex items-start gap-2.5 rounded-2xl bg-pillar-class/35 px-4 py-3 type-meta text-foreground">
                <ShieldIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-pillar-class-foreground" />
                <span>{t('class.myClasses.privacy')}</span>
              </div>
              <ActionGroup className="gap-4">
                <Button data-part="btn" type="submit" size="lg" disabled={pending}>
                  {pending ? <Spinner data-icon="inline-start" /> : null}
                  {t('class.link.join')}
                  <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
                </Button>
                <Button type="button" variant="link" size="lg" onClick={onLater}>
                  {t('class.link.later')}
                </Button>
              </ActionGroup>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
