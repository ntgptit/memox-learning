import { ChevronLeftIcon, FlameIcon, SendIcon } from 'lucide-react'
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
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink } from '@/shared/ui'

import type { ClassExamVersion, ClassRemediation, ClassStudentNeedingHelp, RemediationDraft } from '../data/exam-class-heatmap'
import {
  REMEDIATION_MAX_QUESTIONS,
  dueAtOfDay,
  type ClassHeatmapSummary,
  type HeatmapCell,
  type HeatmapSeverity,
  type RemediationPick,
} from '../domain/class-heatmap'

import { EXAM_BENTO_CARD, EXAM_PAGE_SHELL, EXAM_STAGE_BAND, EXAM_STAGE_COLUMN, ExamFramedRowsSkeleton, ExamLoadError } from './exam-blocks'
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
  return version.available ? base : `${base} · ${retiredLabel}`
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

  const versionFilter =
    versions.length > 0 ? (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Select
          value={props.versionId ?? ALL_VERSIONS}
          onValueChange={(value) => {
            setSelection(null)
            props.onVersionChange(value === null || value === ALL_VERSIONS ? null : value)
          }}
        >
          <SelectTrigger size="sm" aria-label={t('exam.heatmap.filterVersion')}>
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
      </div>
    ) : null

  return (
    <div data-launch-state={status} className={EXAM_PAGE_SHELL}>
      <div className={EXAM_STAGE_COLUMN}>
        <section aria-labelledby="class-heatmap-title" data-part="band" className={EXAM_STAGE_BAND}>
          <div className="flex flex-col gap-3 px-4 pt-4 pb-6 md:px-10 md:pt-7 md:pb-9">
            <div className="flex items-center gap-2">
              <AppLink to="/teach/classes/$classId" params={{ classId }} aria-label={t('exam.heatmap.backToClass')} className={buttonVariants({ variant: 'quiet', size: 'icon' })}>
                <ChevronLeftIcon aria-hidden="true" />
              </AppLink>
              <h1 id="class-heatmap-title" className="type-title text-foreground md:type-display">
                {t('exam.heatmap.title')}
              </h1>
            </div>
            <p className="max-w-2xl type-lead text-muted-foreground">{t('exam.heatmap.description')}</p>
          </div>
        </section>
      </div>

      <main className="mx-auto flex w-full max-w-312 flex-col gap-8 px-4 pt-6 md:px-6 md:pt-8">
        {status === 'loading' ? (
          <ExamFramedRowsSkeleton count={4} label={t('common.loading')} />
        ) : status === 'error' ? (
          <ExamLoadError title="exam.heatmap.errorTitle" online={props.online} onRetry={props.onRetry} />
        ) : (
          <>
            {versionFilter}
            {cells.length === 0 ? (
              <div className={EXAM_BENTO_CARD}>
                <Empty>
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
              </div>
            ) : (
              <>
                {summary === null ? null : <HeatmapSummaryTiles summary={summary} />}

                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="flex flex-col gap-6 lg:col-span-7">
                    <section aria-labelledby="heatmap-grid-heading" className={cn(EXAM_BENTO_CARD, 'flex flex-col gap-4')}>
                      <div className="flex flex-col gap-0.5">
                        <h2 id="heatmap-grid-heading" className="type-heading text-foreground">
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
                              ? `${cellVersion === undefined ? cell.versionId : formatVersionLabel(cellVersion, retiredLabel)} · ${baseAria}`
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
                    </section>

                    <HeatmapStudentsList students={studentsNeedingHelp} />
                  </div>

                  <div className="flex flex-col gap-6 lg:col-span-5">
                    <section aria-labelledby="heatmap-autopilot-heading" className={cn(EXAM_BENTO_CARD, 'flex flex-col gap-4')}>
                      <h2 id="heatmap-autopilot-heading" className="type-heading text-foreground">
                        {t('exam.heatmap.autopilotTitle')}
                      </h2>
                      <p className="type-meta text-muted-foreground">{t('exam.heatmap.autopilotHint')}</p>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="accent">{t('exam.heatmap.selectedCount', { count: activeRefs.length })}</Badge>
                        <ActionGroup>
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
                        <FieldLabel>{t('exam.heatmap.drillTitleLabel')}</FieldLabel>
                        <Input
                          value={title}
                          maxLength={props.maxTitleLength ?? 160}
                          placeholder={t('exam.heatmap.drillTitlePlaceholder')}
                          onChange={(event) => setTitle(event.target.value)}
                          disabled={assigning || isRetired}
                        />
                      </Field>

                      <Field>
                        <FieldLabel>{t('exam.heatmap.dueLabel')}</FieldLabel>
                        <Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} disabled={assigning || isRetired} />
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
                    </section>

                    <HeatmapAssignedList remediations={remediations} />
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}
