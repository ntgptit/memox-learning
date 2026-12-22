import { CheckIcon, ChevronRightIcon, InfoIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, SectionSurface, sectionSurfaceClassName } from '@/shared/ui'

import type { ImportStep } from '../screens/import-model'
import { ImportColumnOptions, ImportColumnsStep, type ImportColumnOptionsProps, type ImportColumnsStepProps } from './import-columns-step'
import { ImportDataStep, type ImportDataStepProps } from './import-data-step'
import { ImportDeckStep, type ImportDeckStepProps } from './import-deck-step'

export interface ImportViewProps {
  status: 'loading' | 'error' | 'noLanguages' | 'ready'
  step: ImportStep
  data: ImportDataStepProps
  columns: ImportColumnsStepProps & ImportColumnOptionsProps
  deck: ImportDeckStepProps
  problem: string | null
  summary: string | null
  canGoOn: boolean
  onNext: () => void
  onPrevious: () => void
  importing: boolean
  onImport: () => void
}

const IMPORT_STEPS: readonly ImportStep[] = ['data', 'columns', 'deck']
const STEP_PART = ['wiz/dn', 'wiz/cl', 'wiz/cl-2'] as const
const STEP_LABEL = { data: 'import.step.data', columns: 'import.step.columns.short', deck: 'import.step.deck' } as const

function Stepper({ step }: { step: ImportStep }) {
  const t = useT()
  const current = IMPORT_STEPS.indexOf(step)
  return (
    <ol data-slot="section-surface" data-surface="raised" data-part="wiz" aria-label={t('import.wizard.label')} className={sectionSurfaceClassName({ radius: 'lg', density: 'flush', className: 'flex items-center gap-3 px-5 py-3.5' })}>
      {IMPORT_STEPS.map((item, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'next'
        return (
          <li key={item} data-part={STEP_PART[index]} data-current={state === 'current' || undefined} aria-current={state === 'current' ? 'step' : undefined} className="flex items-center gap-3 max-md:hidden max-md:data-current:flex">
            {index === 0 ? null : <span aria-hidden="true" data-done={index <= current || undefined} className="h-0.5 w-8 rounded-full bg-rail data-done:bg-rail-fill max-md:hidden" />}
            <span
              aria-hidden="true"
              data-current={state === 'current' || undefined}
              data-done={state === 'done' || undefined}
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-chip type-label text-muted-foreground data-current:bg-primary data-current:text-primary-foreground data-current:shadow-primary data-done:bg-success/15 data-done:text-success"
            >
              {state === 'done' ? <CheckIcon className="size-4" /> : index + 1}
            </span>
            <span data-current={state === 'current' || undefined} className="type-label whitespace-nowrap text-muted-foreground data-current:text-foreground">
              {t(STEP_LABEL[item])}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Notice({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'destructive' }) {
  return (
    <Alert variant={tone} role={tone === 'destructive' ? 'alert' : undefined}>
      {tone === 'default' ? <InfoIcon aria-hidden="true" /> : null}
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  )
}

export function ImportView(props: ImportViewProps) {
  const t = useT()
  const { step } = props
  const frame = (children: ReactNode) => (
    <div className="flex flex-1 flex-col bg-surface-tint pb-10 md:pb-16">
      <div className="@container mx-auto flex w-full max-w-260 min-w-0 flex-col gap-6 px-4 pt-5 md:gap-8 md:px-6 md:pt-8">
        <h1 data-part="h1" className="type-heading text-foreground max-md:sr-only md:type-title">{t('import.title')}</h1>
        {children}
      </div>
    </div>
  )

  if (props.status === 'loading')
    return frame(
      <SectionSurface aria-busy="true" className="flex flex-col gap-4 p-6">
        <p role="status" aria-busy="true" aria-label={t('common.loading')} className="sr-only type-meta">
          {t('common.loading')}
        </p>
        <Skeleton className="h-11 w-72 max-w-full" />
        <Skeleton className="h-60 w-full" />
      </SectionSurface>,
    )
  if (props.status === 'error') return frame(<Notice tone="destructive">{t('import.loadFailed')}</Notice>)
  if (props.status === 'noLanguages') return frame(<Notice>{t('deck.create.noLanguages')}</Notice>)

  const main = step === 'data' ? <ImportDataStep {...props.data} /> : step === 'columns' ? <ImportColumnsStep {...props.columns} /> : <ImportDeckStep {...props.deck} />
  const message = props.problem === null ? null : <Notice tone="destructive">{props.problem}</Notice>

  return frame(
    <>
      <Stepper step={step} />
      <div data-part="ftwo" className="flex min-w-0 flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <div className="@container flex min-w-0 flex-col gap-6 lg:flex-1">
          {main}
          {step === 'data' ? null : message}
        </div>
        <SectionSurface data-part="ftwo/fstack" className="@container flex min-w-0 flex-col gap-4 p-5 md:p-6 lg:w-95 lg:shrink-0">
          {step === 'columns' ? <ImportColumnOptions {...props.columns} /> : null}
          {props.summary === null || step === 'data' ? null : <p className="type-body text-pretty text-foreground">{props.summary}</p>}
          <div data-part="ftwo/fstack/tip" className="flex items-start gap-3">
            <InfoIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <p className="type-meta text-pretty text-muted-foreground">{t('import.intro')}</p>
          </div>
        </SectionSurface>
      </div>
      <SectionSurface data-part="actbar" radius="lg" className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-end md:px-6">
        <ActionGroup className="w-full flex-wrap justify-between md:w-auto md:justify-end">
          {step === 'data' ? null : (
            <Button data-part="actbar/btn" type="button" variant="outline" size="lg" onClick={props.onPrevious} disabled={props.importing}>
              {t('import.wizard.previous')}
            </Button>
          )}
          {step === 'deck' ? (
            <Button data-part="actbar/btn-2" type="button" size="lg" onClick={props.onImport} disabled={props.importing || props.problem !== null}>
              {props.importing ? <Spinner data-icon="inline-start" /> : null}
              {props.importing ? t('import.submitting') : t('import.submit')}
            </Button>
          ) : (
            <Button data-part="actbar/btn-2" type="button" size="lg" className={step === 'data' ? 'w-full md:w-fit' : undefined} onClick={props.onNext} disabled={!props.canGoOn}>
              {t('import.wizard.next')}
              <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          )}
        </ActionGroup>
      </SectionSurface>
    </>,
  )
}
