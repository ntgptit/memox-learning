import { PlusIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { AdminPageHeader, AdminPageShell, type DataTableStatus } from '@/shared/ui'

import type { CatalogueEntry, CatalogueLanguage, CatalogueMediaRule, CatalogueTab, EntryKind } from '../domain/catalogue'
import { CATALOGUE_TABS, ENTRY_KIND_OF_TAB } from '../domain/catalogue'

import { CatalogueGamesTable, type GameRow } from './catalogue-games'
import { CatalogueMediaRulesTable, type MediaRuleRow } from './catalogue-media-rules'

import { CatalogueEntryTable, CatalogueLanguageTable, type LanguageRow } from './catalogue-tables'

export interface CatalogueViewProps {
  status: DataTableStatus
  tab: CatalogueTab
  languages: readonly LanguageRow[]
  partsOfSpeech: readonly { entry: CatalogueEntry; label: string }[]
  genders: readonly { entry: CatalogueEntry; label: string }[]
  studyGames: readonly GameRow[]
  mediaRules: readonly MediaRuleRow[]
  onTabChange: (tab: CatalogueTab) => void
  onRetry: () => void
  onAddLanguage: () => void
  onEditLanguage: (language: CatalogueLanguage) => void
  onEditGenders: (language: CatalogueLanguage) => void
  onAddEntry: (kind: EntryKind) => void
  onEditEntry: (kind: EntryKind, entry: CatalogueEntry) => void
  onAddMediaRule: () => void
  onEditMediaRule: (rule: CatalogueMediaRule) => void
  onDeleteMediaRule: (rule: CatalogueMediaRule) => void
  dialog: ReactNode
}

const TAB_LABEL = {
  languages: 'admin.catalogue.tab.languages',
  'parts-of-speech': 'admin.catalogue.tab.partsOfSpeech',
  genders: 'admin.catalogue.tab.genders',
  games: 'admin.catalogue.tab.games',
  media: 'admin.catalogue.tab.media',
} as const satisfies Record<CatalogueTab, string>

const TAB_DESCRIPTION = {
  languages: 'admin.catalogue.description',
  'parts-of-speech': 'admin.catalogue.description',
  genders: 'admin.catalogue.description',
  games: 'admin.catalogue.descriptionGames',
  media: 'admin.catalogue.descriptionMedia',
} as const satisfies Record<CatalogueTab, string>

function addAction(tab: CatalogueTab, props: CatalogueViewProps, t: ReturnType<typeof useT>): { label: string; run: () => void } | null {
  if (tab === 'languages') return { label: t('admin.catalogue.language.add'), run: props.onAddLanguage }
  if (tab === 'media') return { label: t('admin.catalogue.media.add'), run: props.onAddMediaRule }
  if (tab === 'games') return null
  const kind = ENTRY_KIND_OF_TAB[tab]
  return { label: t(`admin.catalogue.entry.add.${kind}`), run: () => props.onAddEntry(kind) }
}

export function CatalogueView(props: CatalogueViewProps) {
  const t = useT()
  const { status, tab, onTabChange, onRetry, dialog } = props
  const action = addAction(tab, props, t)
  const tabItems = CATALOGUE_TABS.map((value) => ({ value, label: t(TAB_LABEL[value]) }))
  const genderAbbreviations = new Map(props.genders.map(({ entry }) => [entry.id, entry.abbreviation]))
  return (
    <AdminPageShell>
      <AdminPageHeader
        title={t('admin.catalogue.title')}
        subtitle={t(TAB_DESCRIPTION[tab])}
        actions={
          action === null ? undefined : (
            <Button onClick={action.run} disabled={status !== 'ready'}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {action.label}
            </Button>
          )
        }
      />
      <Tabs value={tab} onValueChange={(value: CatalogueTab) => onTabChange(value)} className="gap-3">
        <Select items={tabItems} value={tab} onValueChange={(next: CatalogueTab | null) => next !== null && onTabChange(next)}>
          <SelectTrigger aria-label={t('admin.catalogue.tabs')} className="w-full md:hidden">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {tabItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <TabsList aria-label={t('admin.catalogue.tabs')} className="max-w-full flex-wrap max-md:hidden">
          {tabItems.map((item) => (
            <TabsTrigger key={item.value} value={item.value}>
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="languages">
          <CatalogueLanguageTable status={status} onRetry={onRetry} languages={props.languages} genderAbbreviations={genderAbbreviations} onEdit={props.onEditLanguage} onEditGenders={props.onEditGenders} />
        </TabsContent>
        <TabsContent value="parts-of-speech">
          <CatalogueEntryTable status={status} onRetry={onRetry} label={t('admin.catalogue.tab.partsOfSpeech')} entries={props.partsOfSpeech} onEdit={(entry) => props.onEditEntry('partOfSpeech', entry)} />
        </TabsContent>
        <TabsContent value="genders">
          <CatalogueEntryTable status={status} onRetry={onRetry} label={t('admin.catalogue.tab.genders')} entries={props.genders} onEdit={(entry) => props.onEditEntry('gender', entry)} />
        </TabsContent>
        <TabsContent value="games">
          <CatalogueGamesTable status={status} onRetry={onRetry} games={props.studyGames} />
        </TabsContent>
        <TabsContent value="media">
          <CatalogueMediaRulesTable status={status} onRetry={onRetry} rules={props.mediaRules} onEdit={props.onEditMediaRule} onDelete={props.onDeleteMediaRule} />
        </TabsContent>
      </Tabs>
      {dialog}
    </AdminPageShell>
  )
}
