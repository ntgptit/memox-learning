import { PencilIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { useT } from '@/shared/hooks/use-t'
import { adminPageVariants, DataTableSearch } from '@/shared/ui'

import type { AppSetting } from '../data/settings-admin'
import { draftOf, parseDraft, type SettingValue } from '../domain/setting-draft'

export interface SettingsViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  settings: readonly AppSetting[]
  onRetry: () => void
  onSave: (key: string, value: SettingValue) => Promise<boolean>
  onEditDetails: (setting: AppSetting) => void
}

function DetailsButton({ setting, onEditDetails }: { setting: AppSetting; onEditDetails: SettingsViewProps['onEditDetails'] }) {
  const t = useT()
  return (
    <Button type="button" variant="ghost" size="sm" className="self-start" aria-label={t('admin.settings.details.actionOf', { key: setting.key })} onClick={() => onEditDetails(setting)}>
      <PencilIcon data-icon="inline-start" aria-hidden="true" />
      {t('admin.settings.details.action')}
    </Button>
  )
}

function useDefaultText() {
  const t = useT()
  return (setting: AppSetting) => `${t('admin.settings.col.default')}: ${setting.type === 'boolean' ? t(setting.defaultValue === true ? 'admin.settings.on' : 'admin.settings.off') : String(setting.defaultValue)}`
}

function FlagRow({ setting, onSave, onEditDetails }: { setting: AppSetting; onSave: SettingsViewProps['onSave']; onEditDetails: SettingsViewProps['onEditDetails'] }) {
  const defaultText = useDefaultText()
  const id = useId()
  const [pending, setPending] = useState(false)
  return (
    <li className="flex min-w-0 items-start justify-between gap-4 px-4 py-4 md:px-5">
      <span className="flex min-w-0 flex-col gap-0.5">
        <Label htmlFor={id} className="break-all">
          {setting.key}
        </Label>
        <span className="text-pretty type-meta text-muted-foreground">{setting.description}</span>
        <span className="type-meta text-muted-foreground">{defaultText(setting)}</span>
        <DetailsButton setting={setting} onEditDetails={onEditDetails} />
      </span>
      <Switch
        id={id}
        checked={setting.value === true}
        disabled={pending}
        onCheckedChange={(checked: boolean) => {
          setPending(true)
          void onSave(setting.key, checked).finally(() => setPending(false))
        }}
      />
    </li>
  )
}

function ValueRow({ setting, onSave, onEditDetails }: { setting: AppSetting; onSave: SettingsViewProps['onSave']; onEditDetails: SettingsViewProps['onEditDetails'] }) {
  const t = useT()
  const defaultText = useDefaultText()
  const id = useId()
  const [draft, setDraft] = useState(draftOf(setting.value))
  const [shown, setShown] = useState(setting.value)
  const [invalid, setInvalid] = useState(false)
  const [pending, setPending] = useState(false)
  if (shown !== setting.value) {
    setShown(setting.value)
    setDraft(draftOf(setting.value))
  }
  const dirty = draft !== draftOf(setting.value)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (setting.type === 'boolean') return
    const value = parseDraft(setting.type, draft)
    if (value === null) return setInvalid(true)
    setPending(true)
    void onSave(setting.key, value).finally(() => setPending(false))
  }
  return (
    <li className="flex flex-col gap-2 px-4 py-4 md:px-5">
      <form onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start">
        <Field data-invalid={invalid || undefined} data-disabled={pending || undefined} className="min-w-0 flex-1">
          <FieldLabel htmlFor={id} className="break-all">
            {setting.key}
          </FieldLabel>
          <Input
            id={id}
            size="compact"
            inputMode={setting.type === 'number' ? 'decimal' : 'text'}
            autoComplete="off"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value)
              setInvalid(false)
            }}
            disabled={pending}
            aria-invalid={invalid || undefined}
          />
          {invalid ? <FieldError>{t('admin.settings.invalid')}</FieldError> : <FieldDescription>{`${setting.description} ${defaultText(setting)}.`}</FieldDescription>}
        </Field>
        <Button type="submit" variant="outline" disabled={!dirty || pending} className="self-start sm:mt-7">
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {t('admin.settings.save')}
        </Button>
      </form>
      <DetailsButton setting={setting} onEditDetails={onEditDetails} />
    </li>
  )
}

function Group({ id, title, hint, settings, onSave, onEditDetails }: { id: string; title: string; hint: string; settings: readonly AppSetting[]; onSave: SettingsViewProps['onSave']; onEditDetails: SettingsViewProps['onEditDetails'] }) {
  if (settings.length === 0) return null
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-balance type-heading text-foreground">
          {title}
        </h2>
        <p className="text-pretty type-meta text-muted-foreground">{hint}</p>
      </div>
      <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface-raised shadow-card-rest">
        {settings.map((setting) => (setting.type === 'boolean' ? <FlagRow key={setting.key} setting={setting} onSave={onSave} onEditDetails={onEditDetails} /> : <ValueRow key={setting.key} setting={setting} onSave={onSave} onEditDetails={onEditDetails} />))}
      </ul>
    </section>
  )
}

export function SettingsView({ status, settings, onRetry, onSave, onEditDetails, dialog }: SettingsViewProps & { dialog: ReactNode }) {
  const t = useT()
  const [search, setSearch] = useState('')
  const needle = search.trim().toLowerCase()
  const shown = needle === '' ? settings : settings.filter((setting) => setting.key.toLowerCase().includes(needle) || setting.description.toLowerCase().includes(needle))
  return (
    <div className={adminPageVariants({ measure: 'form', density: 'compact' })}>
      <header data-part="ph" className="flex min-w-0 flex-col gap-1">
        <h1 className="text-balance type-title text-foreground max-md:sr-only md:max-lg:type-heading">{t('admin.settings.title')}</h1>
        <p className="text-pretty type-meta text-muted-foreground">{t('admin.settings.description')}</p>
      </header>
      {status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : status === 'error' || status === 'offline' ? (
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
          <AlertTitle>{t('admin.settings.loadFailed')}</AlertTitle>
          {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : (
        <>
          <DataTableSearch value={search} label={t('admin.settings.search')} onSearch={setSearch} />
          {shown.length === 0 ? <p className="rounded-3xl border border-dashed border-border bg-surface-raised/60 px-5 py-10 text-center type-body text-muted-foreground">{t('admin.settings.none')}</p> : null}
          <Group id="settings-public" title={t('admin.settings.publicGroup')} hint={t('admin.settings.publicHint')} settings={shown.filter((setting) => setting.isPublic)} onSave={onSave} onEditDetails={onEditDetails} />
          <Group id="settings-internal" title={t('admin.settings.internalGroup')} hint={t('admin.settings.internalHint')} settings={shown.filter((setting) => !setting.isPublic)} onSave={onSave} onEditDetails={onEditDetails} />
        </>
      )}
      {dialog}
    </div>
  )
}
