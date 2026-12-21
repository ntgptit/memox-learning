import { useState } from 'react'

import { usePermission } from '@/features/auth'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { errorCode } from '@/shared/errors/error-code'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { saveSectionTemplates, saveTemplateAsNew, updateTemplateText } from '../data/exam-templates'
import { nameForNewTemplate, structureChanged, type ManagedTemplate } from '../domain/exam-templates'
import { checkSectionRows, moveRow, newSectionRow, removedGroups, rowsFromTemplates, type SectionGroupRow, type SectionRowProblem } from '../domain/section-templates'
import { useGroupTemplates } from '../hooks/use-group-templates'
import { GroupTemplateEditor, TemplateNewConfirm, type TemplateDraft } from '../ui/group-template-editor'
import { GroupTemplatesView } from '../ui/group-templates-view'
import { SectionRemoveConfirm, SectionTemplatesDialog } from '../ui/section-templates-dialog'

const log = createLogger('admin-group-templates')

const draftOf = (template: ManagedTemplate): TemplateDraft => ({
  label: template.label,
  instruction: template.instruction,
  questionCount: String(template.questionCount),
  hasPassage: template.hasPassage,
  questionContent: template.questionContent,
  newName: '',
})

export function GroupTemplatesScreen() {
  const t = useT()
  const toast = useToast()
  const isAdmin = usePermission('exams.templates.manage')
  const phone = useIsMobile()
  const online = useOnlineStatus()
  const { frames, list, frame, chooseFrame, templates, reload } = useGroupTemplates()
  const [chosen, setChosen] = useState<string | null>(null)
  const [asking, setAsking] = useState<{ old: string; next: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [layout, setLayout] = useState<{ rows: SectionGroupRow[]; problems: readonly SectionRowProblem[]; added: number; removing: readonly string[] } | null>(null)
  const rows = templates.status === 'ready' ? templates.value : []
  const active = rows.find((one) => one.id === chosen) ?? (phone || chosen !== null ? undefined : rows[0])
  const [edited, setDraft] = useState<{ id: string; draft: TemplateDraft } | null>(null)
  const draft = active === undefined ? null : edited?.id === active.id ? edited.draft : draftOf(active)
  const status = !isAdmin ? 'forbidden' : frames.status === 'error' || templates.status === 'error' ? (online ? 'error' : 'offline') : frames.status === 'loading' || (frame !== undefined && templates.status === 'loading') ? 'loading' : 'ready'

  const choose = (id: string | null) => {
    setChosen(id)
    setDraft(null)
  }
  const structure = draft === null ? null : { label: draft.newName, questionCount: Number(draft.questionCount), hasPassage: draft.hasPassage, questionContent: draft.questionContent }
  const changed = active !== undefined && structure !== null && structureChanged(active, structure)
  const taken = rows.map((one) => one.label)
  const newName = draft === null ? null : nameForNewTemplate(draft.newName, taken)
  const newNameError = draft === null || draft.newName.trim() === '' || newName !== null ? null : t('admin.exams.templates.editor.newNameInvalid')

  const run = async (write: () => Promise<string>) => {
    setBusy(true)
    try {
      toast.add({ title: await write(), type: 'success' })
      setAsking(null)
      setDraft(null)
      reload()
    } catch (error) {
      log.warn('saving a template group failed', error)
      toast.add({ title: t(errorCode(error) === '42501' ? 'admin.exams.templates.forbidden' : 'admin.exams.templates.saveFailed'), type: 'error', priority: 'high' })
    } finally {
      setBusy(false)
    }
  }
  const saveText = () => {
    const client = getSupabaseClient()
    if (client === null || active === undefined || draft === null) return
    void run(async () => t('admin.exams.templates.saved', { count: await updateTemplateText(client, active.id, draft.label, draft.instruction) }))
  }
  const saveNew = () => {
    const client = getSupabaseClient()
    if (client === null || active === undefined || structure === null || newName === null) return
    void run(async () => {
      await saveTemplateAsNew(client, active.id, { ...structure, label: newName })
      return t('admin.exams.templates.savedNew', { label: newName })
    })
  }
  const sectionId = frame?.sectionId ?? null
  const saveStructure = (confirmed: boolean) => {
    const client = getSupabaseClient()
    if (client === null || layout === null || sectionId === null || frame === undefined) return
    const checked = checkSectionRows(layout.rows, frame.questionCount)
    if (!checked.ok) return setLayout({ ...layout, problems: checked.problems })
    const removed = removedGroups(rows, layout.rows)
    if (removed.length > 0 && !confirmed) return setLayout({ ...layout, removing: removed })
    setLayout({ ...layout, removing: [] })
    setBusy(true)
    saveSectionTemplates(client, sectionId, checked.groups)
      .then(() => {
        toast.add({ title: t('admin.exams.templates.structure.saved'), type: 'success' })
        setLayout(null)
        choose(null)
        reload()
      })
      .catch((error: unknown) => {
        log.warn('saving a section structure failed', error)
        toast.add({ title: t(errorCode(error) === '42501' ? 'admin.exams.templates.forbidden' : 'admin.exams.templates.structure.failed'), type: 'error', priority: 'high' })
      })
      .finally(() => setBusy(false))
  }
  const textChanged = active !== undefined && draft !== null && (draft.label !== active.label || draft.instruction !== active.instruction)
  return (
    <GroupTemplatesView
      status={status}
      frames={list}
      frame={frame}
      onFrameChange={(blueprintId) => {
        chooseFrame(blueprintId)
        choose(null)
      }}
      templates={rows}
      chosen={active?.id ?? null}
      onChoose={choose}
      onRetry={reload}
      phone={phone}
      editor={
        active === undefined || draft === null ? null : (
          <GroupTemplateEditor
            key={active.id}
            id={`template-${active.id}`}
            draft={draft}
            onChange={(patch) => setDraft({ id: active.id, draft: { ...draft, ...patch } })}
            textChanged={textChanged}
            structureChanged={changed}
            newNameError={newNameError}
            busy={busy}
            onSaveText={saveText}
            onSaveNew={() => newName !== null && setAsking({ old: active.label, next: newName })}
          />
        )
      }
      onEditStructure={status === 'ready' && frame !== undefined && sectionId !== null ? () => setLayout({ rows: rowsFromTemplates(rows), problems: [], added: 0, removing: [] }) : null}
      dialog={
        <>
          <TemplateNewConfirm asking={asking} busy={busy} onClose={() => setAsking(null)} onConfirm={saveNew} />
          <SectionTemplatesDialog
            open={layout !== null}
            onOpenChange={(next) => !busy && !next && setLayout(null)}
            frameName={frame === undefined ? '' : [frame.levelName, t(frame.skill === 'listening' ? 'admin.exams.skills.listening' : 'admin.exams.skills.reading'), frame.edition].filter((part) => part !== null && part !== '').join(' · ')}
            sectionCount={frame?.questionCount ?? 0}
            rows={layout?.rows ?? []}
            onRowsChange={(next) => layout !== null && setLayout({ ...layout, rows: next, problems: [] })}
            onAdd={() => layout !== null && setLayout({ ...layout, rows: [...layout.rows, newSectionRow(`new-${layout.added}`)], added: layout.added + 1, problems: [] })}
            onMove={(index, delta) => layout !== null && setLayout({ ...layout, rows: moveRow(layout.rows, index, delta), problems: [] })}
            problems={layout?.problems ?? []}
            pending={busy}
            onSubmit={() => saveStructure(false)}
          />
          <SectionRemoveConfirm
            labels={layout?.removing ?? []}
            pending={busy}
            onClose={() => layout !== null && setLayout({ ...layout, removing: [] })}
            onConfirm={() => saveStructure(true)}
          />
        </>
      }
    />
  )
}
