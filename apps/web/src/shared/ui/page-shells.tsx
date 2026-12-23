import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

import { adminPageVariants, type AdminPageVariantProps } from './page-variants'

export type StagePageTone = 'default' | 'exam' | 'story' | 'class'
export type StageTrayOffset = 'default' | 'compact'
export type StagePageSurface = 'flat' | 'stage'
export type StagePageWidth = 'page' | 'reading'

const STAGE_TONE: Readonly<Record<StagePageTone, string | undefined>> = {
  default: undefined,
  exam: 'bg-stage-exam',
  story: 'bg-stage-story',
  class: 'bg-stage-class',
}

const TRAY_OFFSET: Readonly<Record<StagePageSurface, Readonly<Record<StageTrayOffset, string>>>> = {
  flat: { default: '-mt-6 md:-mt-10', compact: '-mt-5 md:-mt-8' },
  stage: { default: 'mt-3 md:-mt-10', compact: 'mt-3 md:-mt-8' },
}

const FLAT_HEAD_WITHOUT_TRAY = 'pb-0 md:pb-0'

const PAGE_WIDTH: Readonly<Record<StagePageWidth, string>> = {
  page: 'max-w-312',
  reading: 'max-w-240',
}

const BAND_SURFACE: Readonly<Record<StagePageSurface, string>> = {
  flat: 'text-foreground md:-mx-10',
  stage: 'dark scheme-stage mx-4 mt-4 overflow-x-clip rounded-4xl bg-stage text-foreground shadow-paper-lift md:mx-0 md:mt-0',
}

const TRAY_SURFACE: Readonly<Record<StagePageSurface, string>> = {
  flat: 'mx-4 md:mx-0',
  stage: 'mx-4 md:mx-10',
}

export interface StagePageShellProps {
  surface?: StagePageSurface
  width?: StagePageWidth
  launchState?: string
  ariaBusy?: boolean
  tone?: StagePageTone
  mist?: boolean
  bandPart?: string
  band: ReactNode
  bandClassName?: string
  tray?: ReactNode
  trayOffset?: StageTrayOffset
  bodyClassName?: string
  children: ReactNode
}

export function StagePageShell({
  surface = 'flat',
  width = 'page',
  launchState,
  ariaBusy,
  tone = 'default',
  mist = true,
  bandPart = 'band',
  band,
  bandClassName,
  tray,
  trayOffset = 'default',
  bodyClassName,
  children,
}: StagePageShellProps) {
  const hasTray = tray !== undefined && tray !== null && tray !== false
  return (
    <div data-slot="stage-page-shell" data-surface={surface} data-launch-state={launchState} aria-busy={ariaBusy} className="relative isolate flex flex-1 flex-col bg-surface-tint">
      {mist ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-24 h-120 bg-linear-to-b from-muted/60 via-surface-tint/60 to-transparent" />
      ) : null}
      <div className={cn('relative mx-auto w-full md:px-6 md:pt-2', PAGE_WIDTH[width], surface === 'flat' && 'overflow-x-clip')}>
        <div
          data-part={bandPart}
          className={cn(BAND_SURFACE[surface], surface === 'stage' && STAGE_TONE[tone], bandClassName, surface === 'flat' && !hasTray && FLAT_HEAD_WITHOUT_TRAY)}
        >
          {band}
        </div>
        {hasTray ? (
          <div data-slot="stage-page-tray" className={cn('relative z-10', TRAY_SURFACE[surface], TRAY_OFFSET[surface][trayOffset])}>
            {tray}
          </div>
        ) : null}
      </div>
      <div data-slot="stage-page-body" className={cn('@container relative mx-auto flex w-full min-w-0 flex-col px-4 pb-14 md:px-6 md:pb-16', PAGE_WIDTH[width], bodyClassName)}>
        {children}
      </div>
    </div>
  )
}

export type FocusPageWidth = 'narrow' | 'standard' | 'wide'

const FOCUS_WIDTH: Readonly<Record<FocusPageWidth, string>> = {
  narrow: 'max-w-180',
  standard: 'max-w-240',
  wide: 'max-w-360',
}

export interface FocusPageShellProps {
  slot?: string
  topBar?: ReactNode
  bottomBar?: ReactNode
  width?: FocusPageWidth
  mainPart?: string
  mainClassName?: string
  children: ReactNode
}

export function FocusPageShell({
  slot = 'focus-page-shell',
  topBar,
  bottomBar,
  width = 'standard',
  mainPart = 'focusmain',
  mainClassName,
  children,
}: FocusPageShellProps) {
  return (
    <div data-slot={slot} className="flex min-h-vvh flex-col bg-surface-tint">
      {topBar}
      <div
        data-part={mainPart}
        className={cn('@container mx-auto flex w-full min-w-0 flex-1 flex-col px-4 pt-5 pb-6 md:px-6 md:pt-10 md:pb-12', FOCUS_WIDTH[width], mainClassName)}
      >
        {children}
      </div>
      {bottomBar}
    </div>
  )
}

export interface AdminPageShellProps extends AdminPageVariantProps {
  className?: string
  children: ReactNode
}

export function AdminPageShell({ measure, kind, spacing, density, className, children }: AdminPageShellProps) {
  return (
    <div data-slot="admin-page-shell" className={cn('@container', adminPageVariants({ measure, kind, spacing, density }), className)}>
      {children}
    </div>
  )
}

export interface AdminPageHeaderProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  className?: string
}

export function AdminPageHeader({ title, subtitle, actions, className }: AdminPageHeaderProps) {
  return (
    <header data-slot="admin-page-header" data-part="ph" className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-3', className)}>
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-balance type-title text-foreground max-md:sr-only">{title}</h1>
        {subtitle === undefined ? null : <p className="text-pretty type-meta text-muted-foreground">{subtitle}</p>}
      </div>
      {actions}
    </header>
  )
}

export interface WorkbenchShellProps {
  header?: ReactNode
  nav?: ReactNode
  preview?: ReactNode
  hasPanes?: boolean
  className?: string
  children: ReactNode
}

export function WorkbenchShell({ header, nav, preview, hasPanes = true, className, children }: WorkbenchShellProps) {
  const showPreview = preview !== undefined && preview !== null && preview !== false
  return (
    <div data-slot="workbench-shell" className={cn('relative isolate flex flex-1 flex-col bg-surface-tint pb-10', className)}>
      {header}
      <div className="mx-auto flex w-full max-w-none min-w-0 flex-col gap-4 px-4 pt-4 md:px-6 md:pt-5">
        <div
          data-slot="workbench-grid"
          className={cn(
            'flex min-w-0 flex-col gap-4',
            hasPanes && 'lg:flex-row lg:items-start',
          )}
        >
          {nav === undefined || nav === null ? null : (
            <div data-slot="workbench-nav" className="@container min-w-0 shrink-0 lg:sticky lg:top-16 lg:z-20 lg:w-60 xl:w-52 2xl:w-60">
              {nav}
            </div>
          )}
          <div data-slot="workbench-main" className="@container min-w-0 flex-1">
            {children}
          </div>
          {showPreview ? (
            <div data-slot="workbench-preview" className="@container hidden min-w-0 shrink-0 xl:sticky xl:top-16 xl:z-20 xl:block xl:w-90 xl:max-h-admin-workbench xl:overflow-y-auto 2xl:w-102">
              {preview}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
