import { FlameIcon, SendIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, SectionSurface, StagePageShell } from '@/shared/ui'

import type { ClassExamVersion, ClassRemediation, ClassStudentNeedingHelp, RemediationDraft } from '../data/exam-class-heatmap'
import {
  REMEDIATION_MAX_QUESTIONS,
  dueAtOfDay,
  type ClassHeatmapSummary,
  type HeatmapCell,
  type HeatmapSeverity,
  type RemediationPick,
} from '../domain/class-heatmap'

import { BACK_LINK, BackLinkContent, ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { HeatmapAssignedList, HeatmapStudentsList, HeatmapSummaryTiles } from './exam-class-heatmap-parts'

export interface ExamClassHeatmapViewProps {
  classId: string
  status: 'loading' | 'error' | 'ready'
  online: boolean
  versionId: string | null
  versions: readonly ClassExamVersion[]
  onVersionChange: (versionId: string | null) => void
  cells: readonly HeatmapCell[]
  summary: ClassHeatmapSummary | null
  suggestion: RemediationPick | null
  studentsNeedingHelp: readonly ClassStudentNeedingHelp[]
  remediations: readonly ClassRemediation[]
  assigning: boolean
  failed: boolean
  maxTitleLength?: number
  onAssign: (draft: Omit<RemediationDraft, 'classId'>) => Promise<string | null>
  onRetry: () => void
}

interface HeatmapSelection {
  versionId: string
  refs: string[]
}

const ALL_VERSIONS = '__all__'

const SEVERITY_TILE: Readonly<Record<HeatmapSeverity, string>> = {
  critical: 'border-destructive/40 bg-destructive-muted text-destructive hover:bg-destructive-muted/80',
  watch: 'border-warning/40 bg-warning/15 text-foreground hover:bg-warning/25',
  solid: 'border-success/30 bg-success-muted text-success hover:bg-success-muted/80',
}

function percentOf(rate: number): number {
  return Math.round(rate * 100)
}

function localizeSkill(t: ReturnType<typeof useT>, skill: string): string {
  if (skill === 'listening') return t('exam.skill.listening')
  if (skill === 'reading') return t('exam.skill.reading')
  return skill
}

function formatVersionLabel(version: ClassExamVersion, retiredLabel: string): string {
  const base = `${version.examTitle} (v${version.versionNumber})`
  return version.available ? base : `${base}\u00A0· ${retiredLabel}`
}

export function ExamClassHeatmapView(props: ExamClassHeatmapViewProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const { classId, status, versions, cells, summary, suggestion, studentsNeedingHelp, remediations, assigning, failed } = props

  const [selection, setSelection] = useState<HeatmapSelection | null>(null)
  const [focusedKey, setFocusedKey] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [assignedOk, setAssignedOk] = useState(false)

  const activeSelection: HeatmapSelection | null =
    selection ?? (suggestion === null ? null : { versionId: suggestion.versionId, refs: [...suggestion.refs] })
  const activeVersionId = activeSelection !== null && activeSelection.versionId !== '' ? activeSelection.versionId : null
  const activeRefs = activeSelection?.refs ?? []
  const versionById = new Map(versions.map((item) => [item.versionId, item]))
  const selectedVersion = activeVersionId === null ? null : (versionById.get(activeVersionId) ?? null)
  const canAssignVersion = selectedVersion !== null && selectedVersion.available
  const isRetired = selectedVersion !== null && !selectedVersion.available
  const focusedCell = cells.find((cell) => `${cell.versionId}:${cell.ref}` === focusedKey) ?? cells[0] ?? null
  const retiredLabel = t('exam.heatmap.versionRetired')
  const selectedFilterMeta = props.versionId === null ? null : (versionById.get(props.versionId) ?? null)
  const selectedFilterLabel = selectedFilterMeta === null ? t('exam.heatmap.allVersions') : formatVersionLabel(selectedFilterMeta, retiredLabel)

  const toggleCell = (cell: HeatmapCell) => {
    setFocusedKey(`${cell.versionId}:${cell.ref}`)
    setAssignedOk(false)
    if (activeSelection === null || activeSelection.versionId !== cell.versionId) {
      setSelection({ versionId: cell.versionId, refs: [cell.ref] })
      return
    }
    if (activeSelection.refs.includes(cell.ref)) {
      setSelection({ versionId: cell.versionId, refs: activeSelection.refs.filter((ref) => ref !== cell.ref) })
      return
    }
    if (activeSelection.refs.length >= REMEDIATION_MAX_QUESTIONS) return
    setSelection({ versionId: cell.versionId, refs: [...activeSelection.refs, cell.ref] })
  }

  const handleAssign = async () => {
    if (!canAssignVersion || activeVersionId === null || activeRefs.length === 0 || title.trim() === '') return
    setAssignedOk(false)
    const id = await props.onAssign({
      versionId: activeVersionId,
      title: title.trim(),
      questionRefs: activeRefs,
      dueAt: dueAtOfDay(dueDate),
    })
    if (id !== null) {
      setTitle('')
      setDueDate('')
      setAssignedOk(true)
    }
  }

  const heading = t('exam.heatmap.title')
  const hasTray = status === 'ready' && cells.length > 0 && summary !== null
  const versionFilter =
    versions.length > 0 ? (
      <SectionSurface surface="outlined" density="compact" data-filter-bar="" className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-5">
        <span className="type-label text-foreground">{t('exam.heatmap.filterVersion')}</span>
        <Select
          value={props.versionId ?? ALL_VERSIONS}
          onValueChange={(value) => {
            setSelection(null)
            props.onVersionChange(value === null || value === ALL_VERSIONS ? null : value)
          }}
        >
          <SelectTrigger size="sm" aria-label={t('exam.heatmap.filterVersion')} className="max-w-full min-w-0 sm:w-auto">
            <SelectValue>{selectedFilterLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VERSIONS}>{t('exam.heatmap.allVersions')}</SelectItem>
            {versions.map((option) => (
              <SelectItem key={option.versionId} value={option.versionId}>
                {formatVersionLabel(option, retiredLabel)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SectionSurface>
    ) : null

  return (
    <StagePageShell
      launchState={status}
      ariaBusy={status === 'loading' || undefined}
      tone="exam"
      bandClassName={hasTray ? 'px-4 pt-4 pb-10 md:px-10 md:pt-7 md:pb-14' : 'px-4 pt-4 pb-6 md:px-10 md:pt-7 md:pb-9'}
      band={
        <section aria-labelledby="class-heatmap-title" className="flex flex-col gap-2">
          <div className="max-md:hidden">
            <AppLink to="/teach/classes/$classId" params={{ classId }} className={cn(BACK_LINK, 'motion-safe:transition-colors')}>
              <BackLinkContent label={t('exam.heatmap.backToClass')} />
            </AppLink>
          </div>
          <h1 id="class-heatmap-title" aria-label={heading} className="type-title text-balance text-foreground max-md:sr-only md:type-display">
            {glueLastWord(heading)}
          </h1>
          <p className="max-w-2xl text-pretty type-lead text-muted-foreground">{t('exam.heatmap.description')}</p>
        </section>
      }
      tray={hasTray && summary !== null ? <HeatmapSummaryTiles summary={summary} asTray /> : undefined}
      bodyClassName="gap-12 pt-6 md:gap-14 md:pt-8"
    >
      {status === 'loading' ? (
        <SectionSurface className="p-5 md:p-6">
          <ExamRowsSkeleton rows={4} label={t('common.loading')} />
        </SectionSurface>
      ) : status === 'error' ? (
        <SectionSurface className="p-5 md:p-6">
          <ExamLoadError title="exam.heatmap.errorTitle" online={props.online} onRetry={props.onRetry} />
        </SectionSurface>
      ) : (
        <>
          {versionFilter}
          {cells.length === 0 ? (
            <SectionSurface density="flush" className="px-0 py-6 max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none sm:p-6 md:p-10">
              <Empty className="p-0 text-wrap md:p-0">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <FlameIcon aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>{t('exam.heatmap.emptyTitle')}</EmptyTitle>
                  <EmptyDescription>{t('exam.heatmap.emptyBody')}</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <AppLink to="/teach/classes/$classId" params={{ classId }} className={buttonVariants({ variant: 'outline' })}>
                    {t('exam.heatmap.backToClass')}
                  </AppLink>
                </EmptyContent>
              </Empty>
            </SectionSurface>
          ) : (
            <div className="grid min-w-0 items-start gap-12 lg:grid-cols-12 lg:gap-6">
              <div className="@container flex min-w-0 flex-col gap-6 lg:col-span-7">
                <SectionSurface as="section" aria-labelledby="heatmap-grid-heading" className="flex flex-col gap-4">
                  <div className="flex flex-col gap-0.5">
                    <h2 id="heatmap-grid-heading" className="type-heading text-foreground large-type:max-md:type-item">
                      {t('exam.heatmap.gridTitle')}
                    </h2>
                    <p className="type-meta text-muted-foreground">{t('exam.heatmap.gridHint')}</p>
                  </div>

                  <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 md:grid-cols-8">
                    {cells.map((cell) => {
                      const wrongPct = percentOf(cell.wrongRate)
                      const picked = activeSelection !== null && activeSelection.versionId === cell.versionId && activeSelection.refs.includes(cell.ref)
                      const baseAria = t('exam.heatmap.cellAria', { number: cell.number, percent: wrongPct })
                      const cellVersion = versionById.get(cell.versionId)
                      const cellAria =
                        props.versionId === null
                          ? `${cellVersion === undefined ? cell.versionId : `${cellVersion.examTitle} (v${cellVersion.versionNumber})${cellVersion.available ? '' : ` · ${retiredLabel}`}`} · ${baseAria}`
                          : baseAria
                      return (
                        <motion.div key={`${cell.versionId}:${cell.ref}`} whileTap={reduced ? undefined : { scale: 0.96 }}>
                          <Button
                            type="button"
                            variant="outline"
                            aria-pressed={picked}
                            aria-label={cellAria}
                            onClick={() => toggleCell(cell)}
                            onFocus={() => setFocusedKey(`${cell.versionId}:${cell.ref}`)}
                            className={cn(
                              'flex h-auto min-h-14 w-full flex-col items-center justify-center rounded-2xl p-2 text-center',
                              SEVERITY_TILE[cell.severity],
                              picked && 'ring-2 ring-primary ring-offset-2 ring-offset-surface-raised',
                            )}
                          >
                            <span className="type-label tabular-nums">{t('exam.heatmap.cellShort', { number: cell.number })}</span>
                            <span className="type-meta tabular-nums">{wrongPct}%</span>
                          </Button>
                        </motion.div>
                      )
                    })}
                  </div>

                  {focusedCell === null ? null : (
                    <p role="status" className="rounded-2xl border border-border bg-surface-tint px-4 py-3 type-meta text-foreground">
                      {t('exam.heatmap.cellDetail', {
                        number: focusedCell.number,
                        skill: localizeSkill(t, focusedCell.skill),
                        wrong: focusedCell.wrongCount,
                        attempts: focusedCell.attemptCount,
                        blank: focusedCell.blankCount,
                      })}
                    </p>
                  )}
                </SectionSurface>

                <HeatmapStudentsList students={studentsNeedingHelp} />
              </div>

              <div className="@container flex min-w-0 flex-col gap-6 lg:col-span-5">
                <SectionSurface as="section" density="compact" aria-labelledby="heatmap-autopilot-heading" className="flex flex-col gap-4 p-3 sm:p-5 md:p-6">
                  <h2 id="heatmap-autopilot-heading" className="type-heading text-foreground large-type:max-md:type-item">
                    {t('exam.heatmap.autopilotTitle')}
                  </h2>
                  <p className="type-meta text-muted-foreground">{t('exam.heatmap.autopilotHint')}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="accent">{t('exam.heatmap.selectedCount', { count: activeRefs.length })}</Badge>
                    <ActionGroup className="w-fit">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={suggestion === null}
                        onClick={() => setSelection(suggestion === null ? null : { versionId: suggestion.versionId, refs: [...suggestion.refs] })}
                      >
                        {t('exam.heatmap.useSuggested')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={activeRefs.length === 0}
                        onClick={() => setSelection({ versionId: activeVersionId ?? '', refs: [] })}
                      >
                        {t('exam.heatmap.clearSelection')}
                      </Button>
                    </ActionGroup>
                  </div>

                  {isRetired ? (
                    <Alert>
                      <AlertDescription>{t('exam.heatmap.versionRetiredHint')}</AlertDescription>
                    </Alert>
                  ) : null}

                  <Field>
                    <FieldLabel htmlFor="heatmap-drill-title">{t('exam.heatmap.drillTitleLabel')}</FieldLabel>
                    <Input
                      id="heatmap-drill-title"
                      value={title}
                      maxLength={props.maxTitleLength ?? 160}
                      placeholder={t('exam.heatmap.drillTitlePlaceholder')}
                      onChange={(event) => setTitle(event.target.value)}
                      disabled={assigning || isRetired}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="heatmap-due-date">{t('exam.heatmap.dueLabel')}</FieldLabel>
                    <Input id="heatmap-due-date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} disabled={assigning || isRetired} />
                  </Field>

                  {failed ? (
                    <Alert variant="destructive">
                      <AlertDescription>{t('exam.heatmap.assignError')}</AlertDescription>
                    </Alert>
                  ) : null}
                  {assignedOk ? (
                    <p role="status" className="type-label text-success">
                      {t('exam.heatmap.assignSuccess')}
                    </p>
                  ) : null}

                  <Button size="lg" disabled={assigning || !canAssignVersion || activeRefs.length === 0 || title.trim() === ''} onClick={() => void handleAssign()}>
                    <SendIcon data-icon="inline-start" aria-hidden="true" />
                    {assigning ? t('exam.heatmap.assigning') : t('exam.heatmap.assignCta')}
                  </Button>
                </SectionSurface>

                <HeatmapAssignedList remediations={remediations} />
              </div>
            </div>
          )}
        </>
      )}
    </StagePageShell>
  )
}
