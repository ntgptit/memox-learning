import { listRegisteredVolumes } from '@memox/ebook-templates/registry'
import { useState } from 'react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { languageDisplayName } from '@/shared/lib/language-name'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

import type { UpsertBookInput, UpsertSeriesInput } from '../data/ebook-admin-api'
import type {
  AdminEbookAccessMode,
  AdminEbookFidelityTier,
  AdminEbookRow,
  AdminEbookSeriesRow,
  AdminEbookStatus,
  AdminLanguageOption,
} from '../domain/ebook-admin-models'

const STATUSES: readonly AdminEbookStatus[] = ['draft', 'published', 'archived']
const ACCESS_MODES: readonly AdminEbookAccessMode[] = ['public_authenticated', 'class_assigned', 'paid']
const FIDELITY_TIERS: readonly AdminEbookFidelityTier[] = ['crafted', 'reading', 'sheet']

export function AdminSeriesDialog({
  initial,
  languages,
  busy,
  onClose,
  onSubmit,
}: {
  initial: AdminEbookSeriesRow | null
  languages: readonly AdminLanguageOption[]
  busy: boolean
  onClose: () => void
  onSubmit: (input: UpsertSeriesInput) => Promise<boolean>
}) {
  const t = useT()
  const { locale } = useIntl()
  const [slug, setSlug] = useState(initial?.slug ?? '')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [languageId, setLanguageId] = useState(String(initial?.languageId ?? languages[0]?.id ?? 5))
  const [status, setStatus] = useState<AdminEbookStatus>(initial?.status ?? 'draft')
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? 0))

  const languageItems = languages.map((lang) => ({
    value: String(lang.id),
    label: languageDisplayName(lang.code, locale, lang.name),
  }))
  const statusItems = STATUSES.map((value) => ({ value, label: t(`ebooks.admin.status.${value}`) }))

  const handleSubmit = async () => {
    if (slug.trim() === '' || title.trim() === '') return
    const ok = await onSubmit({
      id: initial?.id ?? null,
      slug: slug.trim(),
      title: title.trim(),
      description: description.trim(),
      languageId: Number(languageId),
      coverMediaId: initial?.coverMediaId ?? null,
      status,
      sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
    })
    if (ok) onClose()
  }

  return (
    <ResponsiveOverlay open onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t(initial === null ? 'ebooks.admin.newSeries' : 'ebooks.admin.editSeries')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('ebooks.admin.subtitle')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <div className="flex flex-col gap-4">
            <Field>
              <FieldLabel>{t('ebooks.admin.field.slug')}</FieldLabel>
              <Input size="compact" value={slug} onChange={(e) => setSlug(e.target.value)} disabled={busy} />
            </Field>
            <Field>
              <FieldLabel>{t('ebooks.admin.field.title')}</FieldLabel>
              <Input size="compact" value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
            </Field>
            <Field>
              <FieldLabel>{t('ebooks.admin.field.description')}</FieldLabel>
              <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} disabled={busy} />
            </Field>
            <Field>
              <FieldLabel>{t('ebooks.admin.field.language')}</FieldLabel>
              <Select items={languageItems} value={languageId} onValueChange={(next: string | null) => { if (next !== null) setLanguageId(next) }}>
                <SelectTrigger size="sm" aria-label={t('ebooks.admin.field.language')} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {languageItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>{t('ebooks.admin.field.status')}</FieldLabel>
                <Select items={statusItems} value={status} onValueChange={(next: string | null) => { if (next !== null) setStatus(next as AdminEbookStatus) }}>
                  <SelectTrigger size="sm" aria-label={t('ebooks.admin.field.status')} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {statusItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>{t('ebooks.admin.field.sortOrder')}</FieldLabel>
                <Input size="compact" type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} disabled={busy} />
              </Field>
            </div>
          </div>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="button" disabled={busy || slug.trim() === '' || title.trim() === ''} onClick={() => void handleSubmit()}>
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {t('ebooks.admin.save')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}

export function AdminBookDialog({
  initial,
  seriesList,
  languages,
  busy,
  onClose,
  onSubmit,
}: {
  initial: AdminEbookRow | null
  seriesList: readonly AdminEbookSeriesRow[]
  languages: readonly AdminLanguageOption[]
  busy: boolean
  onClose: () => void
  onSubmit: (input: UpsertBookInput) => Promise<boolean>
}) {
  const t = useT()
  const { locale } = useIntl()
  const volumes = listRegisteredVolumes()
  const [seriesId, setSeriesId] = useState(initial?.seriesId ?? seriesList[0]?.id ?? '')
  const [slug, setSlug] = useState(initial?.slug ?? '')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [level, setLevel] = useState(initial?.level ?? '')
  const [templateKey, setTemplateKey] = useState(initial?.templateKey ?? volumes[0]?.templateKey ?? 'korean-general/book-1')
  const [fidelityTier, setFidelityTier] = useState<AdminEbookFidelityTier>(initial?.fidelityTier ?? 'crafted')
  const [sourceLanguageId, setSourceLanguageId] = useState(String(initial?.sourceLanguageId ?? languages[0]?.id ?? 5))
  const [accessMode, setAccessMode] = useState<AdminEbookAccessMode>(initial?.accessMode ?? 'public_authenticated')
  const [status, setStatus] = useState<AdminEbookStatus>(initial?.status ?? 'draft')

  const seriesItems = seriesList.map((row) => ({ value: row.id, label: row.title }))
  const templateItems = volumes.map((vol) => ({ value: vol.templateKey, label: `${vol.templateKey} (v${vol.templateVersion})` }))
  const languageItems = languages.map((lang) => ({
    value: String(lang.id),
    label: languageDisplayName(lang.code, locale, lang.name),
  }))
  const accessItems = ACCESS_MODES.map((value) => ({ value, label: t(`ebooks.admin.access.${value}`) }))
  const fidelityItems = FIDELITY_TIERS.map((value) => ({ value, label: t(`ebooks.admin.fidelity.${value}`) }))
  const alreadyPublished = initial?.status === 'published'
  const statusItems = STATUSES.filter((value) => value !== 'published' || alreadyPublished).map((value) => ({ value, label: t(`ebooks.admin.status.${value}`) }))

  const handleSubmit = async () => {
    if (seriesId === '' || slug.trim() === '' || title.trim() === '') return
    const ok = await onSubmit({
      id: initial?.id ?? null,
      seriesId,
      slug: slug.trim(),
      title: title.trim(),
      level: level.trim(),
      templateKey,
      fidelityTier,
      sourceLanguageId: Number(sourceLanguageId),
      coverMediaId: initial?.coverMediaId ?? null,
      accessMode,
      status,
    })
    if (ok) onClose()
  }

  return (
    <ResponsiveOverlay open onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t(initial === null ? 'ebooks.admin.newBook' : 'ebooks.admin.editBook')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('ebooks.admin.subtitle')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <div className="flex flex-col gap-4">
            <Field>
              <FieldLabel>{t('ebooks.admin.field.series')}</FieldLabel>
              <Select items={seriesItems} value={seriesId} onValueChange={(next: string | null) => { if (next !== null) setSeriesId(next) }}>
                <SelectTrigger size="sm" aria-label={t('ebooks.admin.field.series')} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent><SelectGroup>{seriesItems.map((item) => (<SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>))}</SelectGroup></SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>{t('ebooks.admin.field.slug')}</FieldLabel>
                <Input size="compact" value={slug} onChange={(e) => setSlug(e.target.value)} disabled={busy} />
              </Field>
              <Field>
                <FieldLabel>{t('ebooks.admin.field.level')}</FieldLabel>
                <Input size="compact" value={level} onChange={(e) => setLevel(e.target.value)} disabled={busy} />
              </Field>
            </div>
            <Field>
              <FieldLabel>{t('ebooks.admin.field.title')}</FieldLabel>
              <Input size="compact" value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>{t('ebooks.admin.field.templateKey')}</FieldLabel>
                <Select items={templateItems} value={templateKey} onValueChange={(next: string | null) => { if (next !== null) setTemplateKey(next) }}>
                  <SelectTrigger size="sm" aria-label={t('ebooks.admin.field.templateKey')} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectGroup>{templateItems.map((item) => (<SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>))}</SelectGroup></SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>{t('ebooks.admin.field.language')}</FieldLabel>
                <Select items={languageItems} value={sourceLanguageId} onValueChange={(next: string | null) => { if (next !== null) setSourceLanguageId(next) }}>
                  <SelectTrigger size="sm" aria-label={t('ebooks.admin.field.language')} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectGroup>{languageItems.map((item) => (<SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>))}</SelectGroup></SelectContent>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field>
                <FieldLabel>{t('ebooks.admin.field.fidelityTier')}</FieldLabel>
                <Select items={fidelityItems} value={fidelityTier} onValueChange={(next: string | null) => { if (next !== null) setFidelityTier(next as AdminEbookFidelityTier) }}>
                  <SelectTrigger size="sm" aria-label={t('ebooks.admin.field.fidelityTier')} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectGroup>{fidelityItems.map((item) => (<SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>))}</SelectGroup></SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>{t('ebooks.admin.field.accessMode')}</FieldLabel>
                <Select items={accessItems} value={accessMode} onValueChange={(next: string | null) => { if (next !== null) setAccessMode(next as AdminEbookAccessMode) }}>
                  <SelectTrigger size="sm" aria-label={t('ebooks.admin.field.accessMode')} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectGroup>{accessItems.map((item) => (<SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>))}</SelectGroup></SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>{t('ebooks.admin.field.status')}</FieldLabel>
                <Select items={statusItems} value={status} onValueChange={(next: string | null) => { if (next !== null) setStatus(next as AdminEbookStatus) }}>
                  <SelectTrigger size="sm" aria-label={t('ebooks.admin.field.status')} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectGroup>{statusItems.map((item) => (<SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>))}</SelectGroup></SelectContent>
                </Select>
                {alreadyPublished ? null : <FieldDescription>{t('ebooks.admin.publish.formHint')}</FieldDescription>}
              </Field>
            </div>
          </div>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="button" disabled={busy || seriesId === '' || slug.trim() === '' || title.trim() === ''} onClick={() => void handleSubmit()}>
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {t('ebooks.admin.save')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
