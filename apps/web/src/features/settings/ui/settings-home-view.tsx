import {
  BellIcon,
  BellRingIcon,
  CircleHelpIcon,
  CopyIcon,
  CopyPlusIcon,
  KeyboardIcon,
  LayoutGridIcon,
  LockIcon,
  MoonIcon,
  RefreshCwIcon,
  SearchIcon,
  Volume2Icon,
  XIcon,
  type LucideIcon,
} from 'lucide-react'
import { useId, useState } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Label } from '@/components/ui/label'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import {
  AppLink,
  SectionSurface,
  SettingsRow,
  SettingsRowEnd,
  SettingsRowIcon,
  SettingsRowItem,
  SettingsRowText,
  StagePageShell,
  settingsRowLinkClassName,
  type SettingsTileTone,
} from '@/shared/ui'

import type { SettingsGroup } from '../domain/settings-groups'

import { SettingsStageBand } from './settings-stage'

export interface SettingsHomeRow {
  group: SettingsGroup
  description: string
  available: boolean
}

export interface SettingsHomeCluster {
  id: 'study' | 'app'
  rows: readonly SettingsHomeRow[]
}

const GROUP_LOOK: Readonly<Record<SettingsGroup, { icon: LucideIcon; tone: SettingsTileTone }>> = {
  learning: { icon: CopyPlusIcon, tone: 'vocab' },
  review: { icon: RefreshCwIcon, tone: 'vocab' },
  practice: { icon: LayoutGridIcon, tone: 'vocab' },
  reminders: { icon: BellRingIcon, tone: 'gray' },
  input: { icon: KeyboardIcon, tone: 'gray' },
  audio: { icon: Volume2Icon, tone: 'gray' },
  cards: { icon: CopyIcon, tone: 'gray' },
  appearance: { icon: MoonIcon, tone: 'gray' },
  notifications: { icon: BellIcon, tone: 'gray' },
  account: { icon: LockIcon, tone: 'gray' },
}

const GROUP_KEYWORDS: Readonly<Record<SettingsGroup, readonly MessageId[]>> = {
  learning: ['settings.study.shuffle', 'settings.study.windowSize', 'settings.study.games'],
  review: ['settings.srs.intervals', 'settings.srs.repeatOrder', 'settings.srs.wrongAction'],
  practice: ['settings.games.short.single', 'settings.games.short.recallTimer', 'settings.games.short.fillSeparators'],
  reminders: ['settings.reminders.enabled', 'settings.reminders.windows'],
  input: ['settings.input.mode', 'settings.input.korean'],
  audio: ['settings.speech.title', 'settings.speech.voices', 'settings.autoplay.title'],
  cards: ['settings.cards.duplicates', 'study.font.title'],
  appearance: ['settings.appearance.theme', 'settings.appearance.textSize', 'settings.appearance.language'],
  notifications: ['notification.settings.groups'],
  account: ['account.section.profile', 'account.password.open', 'account.section.session'],
}

function normalizeQuery(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

function rowMatches(row: SettingsHomeRow, needle: string, t: ReturnType<typeof useT>): boolean {
  if (needle === '') return true
  const haystack = [
    row.group,
    t(`settings.tab.${row.group}`),
    t(`settings.group.${row.group}.hint`),
    row.description,
    ...GROUP_KEYWORDS[row.group].map((key) => t(key)),
  ]
    .map(normalizeQuery)
    .join(' ')
  return haystack.includes(needle)
}

function ClusterCard({ cluster, clusterIndex }: { cluster: SettingsHomeCluster; clusterIndex: number }) {
  const t = useT()
  const part = clusterIndex === 0 ? 'settings-group' : `settings-group-${clusterIndex + 1}`
  const headingId = `settings-cluster-${cluster.id}`
  return (
    <SectionSurface
      as="section"
      aria-labelledby={headingId}
      density="flush"
      className="flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 md:px-5">
        <h2 id={headingId} data-part={clusterIndex === 0 ? 'sgl' : `sgl-${clusterIndex + 1}`} className="type-heading text-foreground">
          {t(`settings.cluster.${cluster.id}`)}
        </h2>
        <span className="shrink-0 type-meta tabular-nums text-muted-foreground">
          {t('settings.home.count', { count: cluster.rows.length })}
        </span>
      </div>
      <ul data-slot="settings-group" data-part={part} className="flex flex-col divide-y divide-border">
        {cluster.rows.map((row, rowIndex) => {
          const rowPart = `${part}/${rowIndex === 0 ? 'row' : `row-${rowIndex + 1}`}`
          const look = GROUP_LOOK[row.group]
          const content = (
            <>
              <SettingsRowIcon icon={look.icon} tone={look.tone} />
              <SettingsRowText title={t(`settings.tab.${row.group}`)} description={row.description} />
            </>
          )
          if (!row.available) {
            return (
              <SettingsRow key={row.group} data-part={rowPart}>
                {content}
              </SettingsRow>
            )
          }
          return (
            <SettingsRowItem key={row.group}>
              <AppLink
                to="/settings/$group"
                params={{ group: row.group }}
                data-part={rowPart}
                className={settingsRowLinkClassName('motion-safe:transition-colors')}
              >
                {content}
                <SettingsRowEnd />
              </AppLink>
            </SettingsRowItem>
          )
        })}
      </ul>
    </SectionSurface>
  )
}

function HelpShortcutCard() {
  const t = useT()
  return (
    <SectionSurface as="section" aria-labelledby="settings-home-help" className="flex flex-col gap-3 p-5 md:p-6">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
          <CircleHelpIcon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 id="settings-home-help" className="text-foreground type-item">
            {t('settings.rail.helpTitle')}
          </h2>
          <p className="text-pretty text-muted-foreground type-meta">{t('settings.rail.helpBody')}</p>
        </div>
      </div>
      <AppLink to="/help" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'w-fit' })}>
        {t('settings.rail.helpLink')}
      </AppLink>
    </SectionSurface>
  )
}

export function SettingsHomeView({ clusters }: { clusters: readonly SettingsHomeCluster[] }) {
  const t = useT()
  const searchId = useId()
  const [query, setQuery] = useState('')
  const needle = normalizeQuery(query)
  const visibleClusters = clusters
    .map((cluster) => ({
      ...cluster,
      rows: cluster.rows.filter((row) => rowMatches(row, needle, t)),
    }))
    .filter((cluster) => cluster.rows.length > 0)

  const twoColumnUnfiltered = needle === '' && visibleClusters.length === 2

  return (
    <StagePageShell
      band={<SettingsStageBand title={t('nav.settings')} subtitle={t('settings.home.subtitle')} />}
      bodyClassName="gap-6 pt-6 md:pt-8"
    >
      <SectionSurface className="p-4 md:p-5">
        <div role="search" className="w-full">
          <Label htmlFor={searchId} className="sr-only">
            {t('settings.home.searchLabel')}
          </Label>
          <InputGroup size="compact">
            <InputGroupAddon align="inline-start">
              <SearchIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              id={searchId}
              type="text"
              enterKeyHint="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('settings.home.searchPlaceholder')}
            />
            {query === '' ? null : (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-sm" aria-label={t('settings.home.searchClear')} onClick={() => setQuery('')}>
                  <XIcon aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
        </div>
      </SectionSurface>
      {visibleClusters.length === 0 ? (
        <SectionSurface surface="outlined" density="flush">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{t('settings.home.searchEmpty')}</EmptyTitle>
              <EmptyDescription>{t('settings.home.searchEmptyBody')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button type="button" variant="outline" onClick={() => setQuery('')}>
                {t('settings.home.searchClear')}
              </Button>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      ) : twoColumnUnfiltered ? (
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
          <div className="@container min-w-0">
            <ClusterCard cluster={visibleClusters[0]!} clusterIndex={0} />
          </div>
          <div className="@container flex min-w-0 flex-col gap-6">
            <ClusterCard cluster={visibleClusters[1]!} clusterIndex={1} />
            <HelpShortcutCard />
          </div>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
          {visibleClusters.map((cluster, clusterIndex) => (
            <div key={cluster.id} className="@container min-w-0">
              <ClusterCard cluster={cluster} clusterIndex={clusterIndex} />
            </div>
          ))}
        </div>
      )}
    </StagePageShell>
  )
}
