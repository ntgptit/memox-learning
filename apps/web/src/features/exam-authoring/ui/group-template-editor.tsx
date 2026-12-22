import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

export interface TemplateDraft {
  label: string
  instruction: string
  questionCount: string
  hasPassage: boolean
  questionContent: 'text' | 'image'
  newName: string
}

export interface GroupTemplateEditorProps {
  id: string
  draft: TemplateDraft
  onChange: (patch: Partial<TemplateDraft>) => void
  textChanged: boolean
  structureChanged: boolean
  newNameError: string | null
  busy: boolean
  onSaveText: () => void
  onSaveNew: () => void
}

export function GroupTemplateEditor({ id, draft, onChange, textChanged, structureChanged, newNameError, busy, onSaveText, onSaveNew }: GroupTemplateEditorProps) {
  const t = useT()
  const countValid = /^[1-9]\d{0,1}$/.test(draft.questionCount.trim())
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <section aria-labelledby={`${id}-text`} className="flex flex-col gap-5">
        <h3 id={`${id}-text`} className="type-item text-foreground">
          {t('admin.exams.templates.editor.text')}
        </h3>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`${id}-label`}>{t('admin.exams.templates.editor.label')}</FieldLabel>
            <Input id={`${id}-label`} size="compact" value={draft.label} onChange={(event) => onChange({ label: event.target.value })} disabled={busy} autoComplete="off" />
            <FieldDescription>{t('admin.exams.templates.editor.labelHint')}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-instruction`}>{t('admin.exams.templates.editor.instruction')}</FieldLabel>
            <Textarea id={`${id}-instruction`} lang="ko" value={draft.instruction} onChange={(event) => onChange({ instruction: event.target.value })} disabled={busy} />
            <FieldDescription>{t('admin.exams.templates.editor.instructionHint')}</FieldDescription>
          </Field>
        </FieldGroup>
        <Button className="self-start" disabled={busy || !textChanged || draft.label.trim() === ''} onClick={onSaveText}>
          {busy ? <Spinner data-icon="inline-start" /> : null}
          {t('admin.exams.templates.editor.saveText')}
        </Button>
      </section>
      <section aria-labelledby={`${id}-structure`} className="flex flex-col gap-5 border-t border-border pt-8">
        <div className="flex flex-col gap-1">
          <h3 id={`${id}-structure`} className="type-item text-foreground">
            {t('admin.exams.templates.editor.structure')}
          </h3>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.exams.templates.editor.structureHint')}</p>
        </div>
        <FieldGroup>
          <Field data-invalid={countValid ? undefined : ''}>
            <FieldLabel htmlFor={`${id}-count`}>{t('admin.exams.templates.editor.count')}</FieldLabel>
            <Input id={`${id}-count`} size="compact" inputMode="numeric" value={draft.questionCount} onChange={(event) => onChange({ questionCount: event.target.value })} aria-invalid={countValid ? undefined : true} disabled={busy} className="max-w-32" />
          </Field>
          <Field orientation="horizontal">
            <FieldLabel htmlFor={`${id}-passage`}>{t('admin.exams.templates.editor.passage')}</FieldLabel>
            <Switch id={`${id}-passage`} checked={draft.hasPassage} onCheckedChange={(hasPassage: boolean) => onChange({ hasPassage })} disabled={busy} />
          </Field>
          <FieldSet className="min-w-0 gap-3">
            <FieldLegend>{t('admin.exams.templates.editor.content')}</FieldLegend>
            <ToggleGroup
              aria-label={t('admin.exams.templates.editor.content')}
              value={[draft.questionContent]}
              onValueChange={(value: string[]) => value[0] !== undefined && onChange({ questionContent: value[0] as 'text' | 'image' })}
              disabled={busy}
              className="grid w-full grid-cols-2 sm:w-fit"
            >
              <ToggleGroupItem value="text">{t('admin.exams.templates.editor.contentText')}</ToggleGroupItem>
              <ToggleGroupItem value="image">{t('admin.exams.templates.editor.contentImage')}</ToggleGroupItem>
            </ToggleGroup>
          </FieldSet>
          {structureChanged ? (
            <Field data-invalid={newNameError === null ? undefined : ''}>
              <FieldLabel htmlFor={`${id}-new-name`}>{t('admin.exams.templates.editor.newName')}</FieldLabel>
              <Input id={`${id}-new-name`} size="compact" value={draft.newName} onChange={(event) => onChange({ newName: event.target.value })} aria-invalid={newNameError === null ? undefined : true} disabled={busy} autoComplete="off" />
              {newNameError === null ? <FieldDescription>{t('admin.exams.templates.editor.newNameHint')}</FieldDescription> : <FieldError>{newNameError}</FieldError>}
            </Field>
          ) : null}
        </FieldGroup>
        <Button variant="outline" className="self-start" disabled={busy || !structureChanged || !countValid || newNameError !== null || draft.newName.trim() === ''} onClick={onSaveNew}>
          {t('admin.exams.templates.editor.saveNew')}
        </Button>
      </section>
    </div>
  )
}

export function TemplateNewConfirm({ asking, busy, onClose, onConfirm }: { asking: { old: string; next: string } | null; busy: boolean; onClose: () => void; onConfirm: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open={asking !== null}
      onOpenChange={(open) => !open && !busy && onClose()}
      title={t('admin.exams.templates.confirm.title')}
      description={asking === null ? '' : t('admin.exams.templates.confirm.body', { old: asking.old, new: asking.next })}
      confirmLabel={t('admin.exams.templates.confirm.action')}
      cancelLabel={t('common.cancel')}
      pending={busy}
      onConfirm={onConfirm}
    />
  )
}
