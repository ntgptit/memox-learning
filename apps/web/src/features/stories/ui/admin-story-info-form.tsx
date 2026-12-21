import { useId, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { FileField, IllustrationPicker, StoryBook } from '@/shared/ui'

import type { StoryDraft } from '../data/story-editor-rpc'
import { DEFAULT_LIMITS } from '../domain/story-editing'
import type { StoryOptions } from '../hooks/use-admin-story'

import { STORY_TITLE_MAX } from './admin-story-dialogs'
import { AdminStoryLanguages } from './admin-story-languages'

const DESCRIPTION_MAX = 2000
const NONE = 'none'

export interface CoverUpload {
  uploading: boolean
  sent: number
  failure: string | null
  onFile: (file: File) => void
}

export interface AdminStoryInfoFormProps {
  draft: StoryDraft & { id: string }
  onChange: (draft: StoryDraft & { id: string }) => void
  options: StoryOptions
  coverUrl: string | undefined
  cover: CoverUpload
  busy: boolean
  illustrationKey: number | null
  onIllustrationChange: (key: number | null) => void
  titleMissing: boolean
  translationMissing: boolean
  onSave: () => void
}

function ChoiceSelect({ id, value, items, disabled, onChange }: { id: string; value: string; items: readonly { value: string; label: string }[]; disabled: boolean; onChange: (value: string) => void }) {
  return (
    <Select items={items} value={value} onValueChange={(next: string | null) => next !== null && onChange(next)} disabled={disabled}>
      <SelectTrigger id={id} size="sm" className="w-full">
        <SelectValue />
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
  )
}

function SwitchField({ id, label, hint, checked, disabled, onChange }: { id: string; label: string; hint: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <Field orientation="horizontal" data-disabled={disabled || undefined}>
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <FieldDescription>{hint}</FieldDescription>
      </FieldContent>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={(next: boolean) => onChange(next)} />
    </Field>
  )
}

export function AdminStoryInfoForm({ draft, onChange, options, coverUrl, cover, illustrationKey, onIllustrationChange, busy, titleMissing, translationMissing, onSave }: AdminStoryInfoFormProps) {
  const t = useT()
  const ids = { title: useId(), description: useId(), cover: useId(), text: useId(), level: useId(), learnable: useId(), completed: useId() }
  const set = (patch: Partial<Omit<StoryDraft, 'id'>>) => onChange({ ...draft, ...patch })
  const languages = options.languages.map((language) => ({ value: String(language.id), label: language.name }))
  const none = { value: NONE, label: t('admin.stories.field.none') }
  const level = options.levels.find((tag) => tag.id === draft.levelTagId)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (draft.title.trim() === '') document.getElementById(ids.title)?.focus()
    onSave()
  }
  return (
    <form aria-labelledby="story-info" onSubmit={submit} noValidate className="flex w-full max-w-180 min-w-0 flex-col gap-6">
      <h2 id="story-info" className="type-heading text-foreground">
        {t('admin.stories.infoHeading')}
      </h2>
      <FieldGroup>
        <Field data-invalid={titleMissing || undefined} data-disabled={busy || undefined}>
          <FieldLabel htmlFor={ids.title}>{t('admin.stories.field.title')}</FieldLabel>
          <Input id={ids.title} size="compact" required maxLength={STORY_TITLE_MAX} autoComplete="off" value={draft.title} disabled={busy} aria-invalid={titleMissing || undefined} onChange={(event) => set({ title: event.target.value })} />
          {titleMissing ? <FieldError>{t('admin.stories.problem.empty_text')}</FieldError> : null}
        </Field>
        <Field data-disabled={busy || undefined}>
          <FieldLabel htmlFor={ids.description}>{t('admin.stories.field.description')}</FieldLabel>
          <Textarea id={ids.description} maxLength={DESCRIPTION_MAX} value={draft.description} disabled={busy} onChange={(event) => set({ description: event.target.value })} />
        </Field>
        <Field data-invalid={cover.failure !== null || undefined} data-disabled={busy || cover.uploading || undefined}>
          <FieldLabel htmlFor={ids.cover}>{t('admin.stories.field.cover')}</FieldLabel>
          <div className="flex min-w-0 items-center gap-4">
            <StoryBook title={draft.title} titleLang="ko" level={level?.name ?? ''} size="s" {...(coverUrl === undefined ? { illustration: { key: illustrationKey, seed: draft.id } } : { image: coverUrl })} />
            <FileField
              id={ids.cover}
              accept="image/png,image/jpeg,image/webp"
              aria-label={t('admin.stories.field.coverPick')}
              disabled={busy || cover.uploading}
              invalid={cover.failure !== null}
              onFiles={([file]) => file !== undefined && cover.onFile(file)}
            />
          </div>
          {cover.failure !== null ? (
            <FieldError>{cover.failure}</FieldError>
          ) : cover.uploading ? (
            <FieldDescription role="status">{t('admin.stories.field.coverUploading', { percent: cover.sent })}</FieldDescription>
          ) : (
            <FieldDescription>{t('admin.stories.field.coverHint')}</FieldDescription>
          )}
        </Field>
        <IllustrationPicker value={illustrationKey} onValueChange={onIllustrationChange} seed={draft.id} disabled={busy} />
        <Field data-disabled={busy || undefined}>
          <FieldLabel htmlFor={ids.text}>{t('admin.stories.field.textLanguage')}</FieldLabel>
          <ChoiceSelect id={ids.text} value={String(draft.textLanguageId)} items={languages} disabled={busy} onChange={(value) => set({ textLanguageId: Number(value), translationLanguageIds: draft.translationLanguageIds.filter((id) => id !== Number(value)) })} />
        </Field>
        <AdminStoryLanguages
          value={draft.translationLanguageIds}
          textLanguageId={draft.textLanguageId}
          languages={options.languages}
          max={DEFAULT_LIMITS.maxTranslationLanguages}
          busy={busy}
          missing={translationMissing}
          onChange={(translationLanguageIds) => set({ translationLanguageIds })}
        />
        <Field data-disabled={busy || undefined}>
          <FieldLabel htmlFor={ids.level}>{t('admin.stories.field.level')}</FieldLabel>
          <ChoiceSelect id={ids.level} value={draft.levelTagId ?? NONE} items={[none, ...options.levels.map((tag) => ({ value: tag.id, label: tag.name }))]} disabled={busy} onChange={(value) => set({ levelTagId: value === NONE ? null : value })} />
        </Field>
        {options.tags.length > 0 ? (
          <FieldSet data-disabled={busy || undefined} className="min-w-0">
            <FieldLegend variant="label">{t('admin.stories.field.tags')}</FieldLegend>
            <FieldGroup data-slot="checkbox-group" className="grid grid-cols-1 sm:grid-cols-2">
              {options.tags.map((tag) => (
                <Field key={tag.id} orientation="horizontal">
                  <Checkbox
                    id={`${ids.level}-tag-${tag.id}`}
                    checked={draft.tagIds.includes(tag.id)}
                    disabled={busy}
                    onCheckedChange={(checked) => set({ tagIds: checked === true ? [...draft.tagIds, tag.id] : draft.tagIds.filter((id) => id !== tag.id) })}
                  />
                  <FieldContent>
                    <FieldLabel htmlFor={`${ids.level}-tag-${tag.id}`}>
                      <span data-free-name="" className="min-w-0 text-pretty break-words type-body text-foreground">
                        {tag.name}
                      </span>
                    </FieldLabel>
                  </FieldContent>
                </Field>
              ))}
            </FieldGroup>
          </FieldSet>
        ) : null}
        <SwitchField id={ids.learnable} label={t('admin.stories.field.learnable')} hint={t('admin.stories.field.learnableHint')} checked={draft.isLearnable} disabled={busy} onChange={(isLearnable) => set({ isLearnable })} />
        <SwitchField id={ids.completed} label={t('admin.stories.field.completed')} hint={t('admin.stories.field.completedHint')} checked={draft.isCompleted} disabled={busy} onChange={(isCompleted) => set({ isCompleted })} />
      </FieldGroup>
      <Button type="submit" disabled={busy || cover.uploading} className="self-start">
        {busy ? <Spinner data-icon="inline-start" /> : null}
        {t('admin.stories.saveInfo')}
      </Button>
    </form>
  )
}
