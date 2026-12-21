import type { SupabaseClient } from '@supabase/supabase-js'
import { useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { languageDisplayName } from '@/shared/lib/language-name'
import { createLogger } from '@/shared/logging/logger'

import { deleteMediaRule, saveEntry, saveLanguage, saveMediaRule, setLanguageGenders } from '../data/catalogue-admin'
import type { CatalogueEntry, CatalogueLanguage, CatalogueMediaRule, CatalogueTab, EntryKind } from '../domain/catalogue'
import { catalogueFailure, emptyEntryDraft, emptyLanguageDraft, entryDraftOf, entryLabel, languageDraftOf, type CatalogueFailure } from '../domain/catalogue-draft'
import { emptyMediaRuleDraft, formatLimit, mediaRuleDraftOf } from '../domain/media-rule-draft'
import { useCatalogue } from '../hooks/use-catalogue'
import { CatalogueEntryDialog } from '../ui/catalogue-entry-dialog'
import { CatalogueGendersDialog } from '../ui/catalogue-genders-dialog'
import { CatalogueLanguageDialog } from '../ui/catalogue-language-dialog'
import { CatalogueMediaRuleDeleteDialog } from '../ui/catalogue-media-rule-delete-dialog'
import { CatalogueMediaRuleDialog } from '../ui/catalogue-media-rule-dialog'
import { CatalogueView } from '../ui/catalogue-view'

const log = createLogger('admin-catalogue')

type CatalogueDialog =
  | { kind: 'language'; language: CatalogueLanguage | null }
  | { kind: 'genders'; language: CatalogueLanguage }
  | { kind: 'entry'; entryKind: EntryKind; entry: CatalogueEntry | null }
  | { kind: 'media'; rule: CatalogueMediaRule | null }
  | { kind: 'mediaDelete'; rule: CatalogueMediaRule }

const FAILURE_TEXT = {
  duplicate: 'admin.catalogue.failed.duplicate',
  inUse: 'admin.catalogue.failed.inUse',
  forbidden: 'admin.catalogue.failed.forbidden',
  invalid: 'admin.catalogue.failed.invalid',
  failed: 'admin.catalogue.saveFailed',
} as const satisfies Record<CatalogueFailure, string>

const GAME_NAME: Readonly<Record<string, MessageId>> = { review: 'study.step.review', match: 'study.step.match', guess: 'study.step.guess', recall: 'study.step.recall', fill: 'study.step.fill' }

function gameLabel(code: string, t: ReturnType<typeof useT>): string {
  const id = Object.hasOwn(GAME_NAME, code) ? GAME_NAME[code] : undefined
  return id === undefined ? code : t(id)
}

export interface CatalogueScreenProps {
  tab: CatalogueTab
  onTabChange: (tab: CatalogueTab) => void
}

export function CatalogueScreen({ tab, onTabChange }: CatalogueScreenProps) {
  const t = useT()
  const toast = useToast()
  const online = useOnlineStatus()
  const { locale } = useIntl()
  const { state, reload } = useCatalogue()
  const [dialog, setDialog] = useState<CatalogueDialog | null>(null)
  const [busy, setBusy] = useState(false)
  const catalogue = state.status === 'ready' ? state.catalogue : null
  const labelled = useMemo(() => {
    const label = (entries: readonly CatalogueEntry[]) => entries.map((entry) => ({ entry, label: entryLabel(entry, locale) }))
    const languages = (catalogue?.languages ?? []).map((language) => ({ language, label: languageDisplayName(language.code, locale, language.name) }))
    const studyGames = (catalogue?.studyGames ?? []).map((game) => ({ game, label: gameLabel(game.code, t) }))
    const mediaRules = (catalogue?.mediaRules ?? []).map((rule) => ({ rule, limit: formatLimit(rule.maxBytes, locale) }))
    return { languages, partsOfSpeech: label(catalogue?.partsOfSpeech ?? []), genders: label(catalogue?.genders ?? []), studyGames, mediaRules }
  }, [catalogue, locale, t])

  const run = async (write: (client: SupabaseClient) => Promise<unknown>, texts: { saved: MessageId; inUse: MessageId } = { saved: 'admin.catalogue.saved', inUse: FAILURE_TEXT.inUse }) => {
    const client = getSupabaseClient()
    if (client === null) return
    setBusy(true)
    try {
      await write(client)
      toast.add({ title: t(texts.saved), type: 'success' })
      setDialog(null)
      reload()
    } catch (error: unknown) {
      log.warn('saving a catalogue row failed', error)
      const failure = catalogueFailure(error)
      toast.add({ title: t(failure === 'inUse' ? texts.inUse : FAILURE_TEXT[failure]), type: 'error', priority: 'high' })
    } finally {
      setBusy(false)
    }
  }
  const close = () => setDialog(null)

  const view =
    dialog === null ? null : dialog.kind === 'language' ? (
      <CatalogueLanguageDialog key={dialog.language?.id ?? 'new'} initial={dialog.language === null ? emptyLanguageDraft() : languageDraftOf(dialog.language)} pending={busy} onClose={close} onSubmit={(input) => void run((client) => saveLanguage(client, input))} />
    ) : dialog.kind === 'genders' ? (
      <CatalogueGendersDialog key={dialog.language.id} language={dialog.language} languageLabel={languageDisplayName(dialog.language.code, locale, dialog.language.name)} genders={labelled.genders} pending={busy} onClose={close} onSubmit={(ids) => void run((client) => setLanguageGenders(client, dialog.language.id, ids))} />
    ) : dialog.kind === 'media' ? (
      <CatalogueMediaRuleDialog key={dialog.rule?.mimeType ?? 'new'} initial={dialog.rule === null ? emptyMediaRuleDraft() : mediaRuleDraftOf(dialog.rule)} pending={busy} onClose={close} onSubmit={(input) => void run((client) => saveMediaRule(client, input))} />
    ) : dialog.kind === 'mediaDelete' ? (
      <CatalogueMediaRuleDeleteDialog
        mimeType={dialog.rule.mimeType}
        pending={busy}
        onClose={close}
        onConfirm={() => void run((client) => deleteMediaRule(client, dialog.rule.mimeType), { saved: 'admin.catalogue.media.deleted', inUse: 'admin.catalogue.failed.mediaInUse' })}
      />
    ) : (
      <CatalogueEntryDialog
        key={`${dialog.entryKind}:${dialog.entry?.id ?? 'new'}`}
        kind={dialog.entryKind}
        initial={dialog.entry === null ? emptyEntryDraft() : entryDraftOf(dialog.entry)}
        pending={busy}
        onClose={close}
        onSubmit={(input) => void run((client) => saveEntry(client, dialog.entryKind, input))}
      />
    )

  return (
    <CatalogueView
      status={state.status === 'error' ? (online ? 'error' : 'offline') : state.status}
      tab={tab}
      languages={labelled.languages}
      partsOfSpeech={labelled.partsOfSpeech}
      genders={labelled.genders}
      onTabChange={onTabChange}
      onRetry={reload}
      onAddLanguage={() => setDialog({ kind: 'language', language: null })}
      onEditLanguage={(language) => setDialog({ kind: 'language', language })}
      onEditGenders={(language) => setDialog({ kind: 'genders', language })}
      onAddEntry={(entryKind) => setDialog({ kind: 'entry', entryKind, entry: null })}
      onEditEntry={(entryKind, entry) => setDialog({ kind: 'entry', entryKind, entry })}
      studyGames={labelled.studyGames}
      mediaRules={labelled.mediaRules}
      onAddMediaRule={() => setDialog({ kind: 'media', rule: null })}
      onEditMediaRule={(rule) => setDialog({ kind: 'media', rule })}
      onDeleteMediaRule={(rule) => setDialog({ kind: 'mediaDelete', rule })}
      dialog={view}
    />
  )
}
