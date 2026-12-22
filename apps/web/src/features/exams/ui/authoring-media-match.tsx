import { FileWarningIcon, XIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { AudioMode, AudioSlot, ImageSlot, Matching } from '@/features/exam-authoring'
import { slotName } from '@/features/exam-authoring'
import type { MediaRef } from '@/features/media'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog, FileField } from '@/shared/ui'

import { AuthoringActions, AuthoringBody, AuthoringDialog } from './authoring-dialog'

import { ImagePick, ImagesSummary, type ImageMatchSummary } from './authoring-image-pick'
import { MediaField } from './authoring-media-field'

export interface MediaBatch {
  progress: { done: number; total: number } | null
  failure: string | null
  onPick: (files: File[]) => void
  onRemove: (index: number) => void
}

export interface MediaMatchDialogProps {
  skill: 'listening' | 'reading'
  space: 'system' | 'personal'
  images: MediaBatch & {
    slots: readonly ImageSlot[]
    files: readonly MediaRef[]
    previews: readonly string[]
    matching: Matching
    summary: ImageMatchSummary
    onAssign: (key: string, file: number | null) => void
  }
  audio: (MediaBatch & {
    mode: AudioMode
    modeChanged: boolean
    onModeChange: (mode: AudioMode) => void
    singleFile: MediaRef | null
    onSingleFile: (file: MediaRef | null) => void
    slots: readonly AudioSlot[]
    files: readonly MediaRef[]
    matching: Matching
    onAssign: (key: string, file: number | null) => void
    startOf: (key: string) => string
    onStart: (key: string, value: string) => void
    invalidStarts: readonly string[]
  }) | null
  pending: number
  replaces: number
  busy: boolean
  onApply: () => void
  onClose: () => void
}

const NONE = 'none'

function Uploads({ id, label, accept, files, batch, empty }: { id: string; label: string; accept: string; files: readonly MediaRef[]; batch: MediaBatch; empty: string }) {
  const t = useT()
  return (
    <FieldSet className="min-w-0 gap-3">
      <FieldLegend>{label}</FieldLegend>
      {files.length === 0 ? (
        <FieldDescription className="min-w-0 break-words">{empty}</FieldDescription>
      ) : (
        <ul className="flex min-w-0 flex-col gap-2">
          {files.map((file, index) => (
            <li key={file.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-surface-tint py-1 pr-1 pl-4">
              <span className="min-w-0 flex-1 truncate type-body text-foreground">{file.name}</span>
              <Button variant="ghost" size="icon-sm" aria-label={t('admin.exams.newFlow.audio.remove', { name: file.name })} onClick={() => batch.onRemove(index)}>
                <XIcon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {batch.progress !== null ? (
        <p role="status" className="flex items-center gap-3 type-meta text-muted-foreground">
          <Spinner aria-hidden="true" />
          {t('admin.exams.images.uploading', batch.progress)}
        </p>
      ) : (
        <Field data-invalid={batch.failure === null ? undefined : ''} className="min-w-0">
          <FieldLabel htmlFor={id} className="sr-only">
            {label}
          </FieldLabel>
          <FileField id={id} accept={accept} multiple invalid={batch.failure !== null} onFiles={batch.onPick} />
          {batch.failure === null ? null : <FieldError>{batch.failure}</FieldError>}
        </Field>
      )}
    </FieldSet>
  )
}

function SlotRow({ name, label, files, value, onChange, current, pick }: { name: string; label: string; files: readonly MediaRef[]; value: number | undefined; onChange: (file: number | null) => void; current: ReactNode; pick?: ReactNode }) {
  const t = useT()
  const items = [{ value: NONE, label: t('admin.exams.images.unmatchedPlaceholder') }, ...files.map((file, index) => ({ value: String(index), label: file.name }))]
  return (
    <li className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      <span className="flex min-w-0 items-center gap-3 sm:w-56">
        {pick}
        <span className="flex min-w-0 flex-col">
        <span className="type-body text-foreground">{name}</span>
        {current}
        </span>
      </span>
      <Select items={items} value={value === undefined ? NONE : String(value)} onValueChange={(next: string | null) => onChange(next === null || next === NONE ? null : Number(next))}>
        <SelectTrigger size="sm" aria-label={label} className="w-full min-w-0 sm:flex-1">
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
    </li>
  )
}

function ImagesPart({ images }: Pick<MediaMatchDialogProps, 'images'>) {
  const t = useT()
  if (images.slots.length === 0) return <p className="type-body text-muted-foreground">{t('admin.exams.images.none')}</p>
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <Uploads id="media-images" label={t('admin.exams.images.uploaded')} accept="image/*" files={images.files} batch={images} empty={t('admin.exams.images.rule')} />
      <section aria-labelledby="media-image-slots" className="flex min-w-0 flex-col gap-3">
        <h3 id="media-image-slots" className="type-item text-foreground">
          {t('admin.exams.images.slots')}
        </h3>
        <ImagesSummary summary={images.summary} total={images.slots.length} files={images.files.length} />
        <ul className="flex flex-col gap-3">
          {images.slots.map((slot) => {
            const name = slotName(t, slot)
            return (
              <SlotRow
                key={slot.key}
                name={name}
                label={t('admin.exams.images.slotFile', { name })}
                files={images.files}
                value={images.matching.bySlot[slot.key]}
                onChange={(file) => images.onAssign(slot.key, file)}
                current={slot.current === null ? null : <span className="truncate type-meta text-muted-foreground">{slot.current.name}</span>}
                pick={<ImagePick name={name} files={images.files} previews={images.previews} value={images.matching.bySlot[slot.key]} onPick={(file) => images.onAssign(slot.key, file)} />}
              />
            )
          })}
        </ul>
      </section>
    </div>
  )
}

const MODES: readonly { value: AudioMode; label: 'admin.exams.media.modeSingle' | 'admin.exams.media.modePerGroup' | 'admin.exams.media.modePerQuestion' }[] = [
  { value: 'single', label: 'admin.exams.media.modeSingle' },
  { value: 'per_group', label: 'admin.exams.media.modePerGroup' },
  { value: 'per_question', label: 'admin.exams.media.modePerQuestion' },
]

function AudioPart({ audio, space }: { audio: NonNullable<MediaMatchDialogProps['audio']>; space: MediaMatchDialogProps['space'] }) {
  const t = useT()
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <FieldSet className="min-w-0 gap-3">
        <FieldLegend>{t('admin.exams.media.mode')}</FieldLegend>
        <ToggleGroup aria-label={t('admin.exams.media.mode')} value={[audio.mode]} onValueChange={(value: string[]) => value[0] !== undefined && audio.onModeChange(value[0] as AudioMode)} className="grid w-full grid-cols-1 sm:w-fit sm:grid-flow-col sm:auto-cols-fr">
          {MODES.map((mode) => (
            <ToggleGroupItem key={mode.value} value={mode.value}>
              {t(mode.label)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {audio.modeChanged ? <FieldDescription className="min-w-0 break-words">{t('admin.exams.media.modeNote')}</FieldDescription> : null}
      </FieldSet>
      {audio.mode === 'single' ? (
        <>
          <MediaField id="media-single" label={t('admin.exams.media.singleFile')} kind="audio" space={space} value={audio.singleFile} onChange={audio.onSingleFile} />
          <section aria-labelledby="media-starts" className="flex min-w-0 flex-col gap-3">
            <h3 id="media-starts" className="type-item text-foreground">
              {t('admin.exams.media.starts')}
            </h3>
            <ul className="flex min-w-0 flex-col gap-3">
              {audio.slots.map((slot) => {
                const invalid = audio.invalidStarts.includes(slot.key)
                return (
                  <li key={slot.key} className="min-w-0">
                    <Field orientation="horizontal" data-invalid={invalid ? '' : undefined} className="min-w-0 flex-wrap">
                      <FieldLabel htmlFor={`media-start-${slot.key}`} className="sm:w-44">
                        {t('admin.exams.images.group', { label: slot.label })}
                      </FieldLabel>
                      <Input id={`media-start-${slot.key}`} inputMode="numeric" value={audio.startOf(slot.key)} onChange={(event) => audio.onStart(slot.key, event.target.value)} aria-invalid={invalid || undefined} className="max-w-32" />
                    </Field>
                  </li>
                )
              })}
            </ul>
            {audio.invalidStarts.length === 0 ? null : <p className="type-meta text-destructive">{t('admin.exams.media.startInvalid')}</p>}
          </section>
        </>
      ) : (
        <>
          <Uploads id="media-audio" label={t('admin.exams.media.audioUploaded')} accept="audio/*" files={audio.files} batch={audio} empty={t(audio.mode === 'per_question' ? 'admin.exams.media.audioRuleQuestion' : 'admin.exams.media.audioRule')} />
          <section aria-labelledby="media-audio-slots" className="flex min-w-0 flex-col gap-3">
            <h3 id="media-audio-slots" className="type-item text-foreground">
              {t('admin.exams.media.groups')}
            </h3>
            <ul className="flex min-w-0 flex-col gap-3">
              {audio.slots.map((slot) => {
                const perQuestion = slot.questionId !== null
                const name = perQuestion ? t('admin.exams.media.question', { number: slot.label }) : t('admin.exams.images.group', { label: slot.label })
                return (
                  <SlotRow
                    key={slot.key}
                    name={name}
                    label={perQuestion ? t('admin.exams.media.questionFile', { number: slot.label }) : t('admin.exams.media.groupFile', { label: slot.label })}
                    files={audio.files}
                    value={audio.matching.bySlot[slot.key]}
                    onChange={(file) => audio.onAssign(slot.key, file)}
                    current={slot.current === null ? null : <span className="truncate type-meta text-muted-foreground">{slot.current.name}</span>}
                  />
                )
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}

export function MediaMatchDialog({ skill, space, images, audio, pending, replaces, busy, onApply, onClose }: MediaMatchDialogProps) {
  const t = useT()
  const [leaving, setLeaving] = useState(false)
  const uploaded = images.files.length + (audio?.files.length ?? 0) > 0
  const close = () => {
    if (busy) return
    if (uploaded) setLeaving(true)
    else onClose()
  }
  const invalid = (audio?.invalidStarts.length ?? 0) > 0
  return (
    <>
      <Dialog open onOpenChange={(open) => !open && close()}>
        <AuthoringDialog
          title={t('admin.exams.media.title')}
          description={t(skill === 'listening' ? 'admin.exams.media.subListening' : 'admin.exams.media.subReading')}
          closeLabel={t('admin.exams.media.exit')}
          size="media"
        >
          <AuthoringBody>
            {audio === null ? (
              <ImagesPart images={images} />
            ) : (
              <Tabs defaultValue="audio" className="min-w-0 gap-6">
                <TabsList aria-label={t('admin.exams.media.title')} className="grid w-full grid-cols-2 sm:w-fit sm:min-w-72">
                  <TabsTrigger value="audio">{t('admin.exams.media.tabAudio')}</TabsTrigger>
                  <TabsTrigger value="images">{t('admin.exams.media.tabImages')}</TabsTrigger>
                </TabsList>
                <TabsContent value="audio" className="min-w-0">
                  <AudioPart audio={audio} space={space} />
                </TabsContent>
                <TabsContent value="images" className="min-w-0">
                  <ImagesPart images={images} />
                </TabsContent>
              </Tabs>
            )}
          </AuthoringBody>
          <AuthoringActions status={replaces > 0 ? <p className="type-meta text-muted-foreground">{t('admin.exams.images.replaces', { count: replaces })}</p> : null}>
            <Button variant="outline" onClick={close} disabled={busy}>
              {t('admin.exams.images.close')}
            </Button>
            <Button onClick={onApply} disabled={busy || pending === 0 || invalid}>
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {busy ? t('admin.exams.images.applying') : t('admin.exams.media.apply', { count: pending })}
            </Button>
          </AuthoringActions>
        </AuthoringDialog>
      </Dialog>
      <ConfirmDialog
        icon={<FileWarningIcon />}
        open={leaving}
        onOpenChange={setLeaving}
        title={t('admin.exams.media.dropTitle')}
        description={t('admin.exams.media.dropBody')}
        confirmLabel={t('admin.exams.images.dropConfirm')}
        cancelLabel={t('common.cancel')}
        destructive
        onConfirm={onClose}
      />
    </>
  )
}
