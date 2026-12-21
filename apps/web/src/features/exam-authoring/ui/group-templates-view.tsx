import { ChevronRightIcon, ListOrderedIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { adminPageVariants } from '@/shared/ui'

import type { ManagedTemplate, TemplateFrame } from '../domain/exam-templates'

export interface GroupTemplatesViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready' | 'forbidden'
  frames: readonly TemplateFrame[]
  frame: TemplateFrame | undefined
  onFrameChange: (blueprintId: string) => void
  templates: readonly ManagedTemplate[]
  chosen: string | null
  onChoose: (id: string | null) => void
  onRetry: () => void
  phone: boolean
  editor: ReactNode
  dialog: ReactNode
  onEditStructure: (() => void) | null
}

function useFrameName() {
  const t = useT()
  return (frame: TemplateFrame) =>
    [frame.levelName, t(frame.skill === 'listening' ? 'admin.exams.skills.listening' : 'admin.exams.skills.reading'), frame.edition, frame.status === 'draft' ? t('admin.exams.templates.draftFrame', { version: frame.version ?? 0 }) : null]
      .filter((part) => part !== null && part !== '')
      .join(' · ')
}

function Ranges({ frame, templates }: { frame: TemplateFrame; templates: readonly ManagedTemplate[] }) {
  const t = useT()
  const done = templates.reduce((sum, one) => sum + one.questionCount, 0)
  const ok = templates.every((one) => one.consistent) && done === frame.questionCount
  return (
    <section aria-label={t('admin.exams.templates.ranges.label')} className="flex flex-col gap-3">
      <p className={cn('type-meta', ok ? 'text-muted-foreground' : 'text-destructive')}>{t(ok ? 'admin.exams.templates.ranges.ok' : 'admin.exams.templates.ranges.bad', { done, total: frame.questionCount })}</p>
      <ol className="flex flex-wrap gap-2">
        {templates.map((one) => (
          <li key={one.id}>
            <Badge variant={one.consistent ? 'secondary' : 'outline'}>{t('admin.exams.templates.ranges.block', { label: one.label, count: one.questionCount })}</Badge>
          </li>
        ))}
      </ol>
    </section>
  )
}

function TemplateRow({ template, active, onChoose }: { template: ManagedTemplate; active: boolean; onChoose: () => void }) {
  const t = useT()
  return (
    <Button variant="row" size="row" aria-current={active ? 'true' : undefined} onClick={onChoose}>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left">
        <span className="type-item text-foreground">{t('admin.exams.templates.group', { label: template.label })}</span>
        <span className="flex flex-wrap gap-x-3 gap-y-1 type-meta text-muted-foreground">
          <span>{t('admin.exams.templates.flag.count', { count: template.questionCount })}</span>
          {template.hasPassage ? <span>{t('admin.exams.templates.flag.passage')}</span> : null}
          {template.questionContent === 'image' ? <span>{t('admin.exams.templates.flag.image')}</span> : null}
          <span>{template.usedBy === 0 ? t('admin.exams.templates.flag.unused') : t('admin.exams.templates.flag.usedBy', { count: template.usedBy })}</span>
        </span>
      </span>
      <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
    </Button>
  )
}

export function GroupTemplatesView({ status, frames, frame, onFrameChange, templates, chosen, onChoose, onRetry, phone, editor, dialog, onEditStructure }: GroupTemplatesViewProps) {
  const t = useT()
  const frameName = useFrameName()
  const active = templates.find((one) => one.id === chosen)
  const items = frames.map((one) => ({ value: one.blueprintId, label: frameName(one) }))
  return (
    <div className={adminPageVariants({ spacing: 'relaxed' })}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('admin.exams.templates.title')}</h1>
          <p className="text-pretty type-meta text-muted-foreground">
            {frame === undefined || status !== 'ready' ? t('admin.exams.templates.subtitleBare') : t('admin.exams.templates.subtitle', { frame: frameName(frame), count: templates.length })}
          </p>
        </div>
        {onEditStructure === null ? null : (
          <Button variant="outline" onClick={onEditStructure}>
            <ListOrderedIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.exams.templates.structure.open')}
          </Button>
        )}
        {items.length > 1 ? (
          <Field className="w-full sm:w-72">
            <FieldLabel htmlFor="template-frame">{t('admin.exams.templates.frame')}</FieldLabel>
            <Select items={items} value={frame?.blueprintId ?? null} onValueChange={(value: string | null) => value !== null && onFrameChange(value)}>
              <SelectTrigger id="template-frame" size="sm" className="w-full">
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
          </Field>
        ) : null}
      </header>
      {status === 'forbidden' ? (
        <Alert>
          <AlertTitle>{t('admin.exams.templates.forbidden')}</AlertTitle>
        </Alert>
      ) : status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : status === 'error' || status === 'offline' ? (
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
          <AlertTitle>{t('admin.exams.templates.loadFailed')}</AlertTitle>
          {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : templates.length === 0 || frame === undefined ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t('admin.exams.templates.empty')}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <Ranges frame={frame} templates={templates} />
          <div className="flex min-w-0 flex-col gap-10 xl:flex-row xl:items-start">
            <section aria-labelledby="template-groups" className="flex min-w-0 flex-col gap-3 xl:w-96 xl:shrink-0">
              <h2 id="template-groups" className="type-heading text-foreground">
                {t('admin.exams.templates.groups')}
              </h2>
              <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface-raised shadow-card-rest">
                {templates.map((one) => (
                  <li key={one.id} className={cn('border-l-4 border-transparent', one.id === chosen && 'border-l-primary bg-accent')}>
                    <TemplateRow template={one} active={one.id === chosen} onChoose={() => onChoose(one.id)} />
                  </li>
                ))}
              </ul>
            </section>
            {active === undefined || phone ? null : (
              <section aria-labelledby="template-editor" className="flex min-w-0 flex-1 flex-col gap-4">
                <h2 id="template-editor" className="type-heading text-foreground">
                  {t('admin.exams.templates.group', { label: active.label })}
                </h2>
                {editor}
              </section>
            )}
          </div>
          {phone ? (
            <Sheet open={active !== undefined} onOpenChange={(open) => !open && onChoose(null)}>
              <SheetContent side="bottom" closeLabel={t('admin.exams.templates.editor.close')}>
                <SheetHeader>
                  <SheetTitle>{active === undefined ? '' : t('admin.exams.templates.group', { label: active.label })}</SheetTitle>
                </SheetHeader>
                <SheetBody className="overflow-y-auto">{editor}</SheetBody>
              </SheetContent>
            </Sheet>
          ) : null}
        </>
      )}
      {dialog}
    </div>
  )
}
