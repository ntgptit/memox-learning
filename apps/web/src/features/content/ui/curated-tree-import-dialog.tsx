import { FileTextIcon, FolderIcon } from 'lucide-react'
import { useId, useMemo, useState, type FormEvent } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

import type { ContentSource } from '../data/content-admin'
import type { LanguageOption } from '../data/curated-decks-admin'
import { planCuratedTree, type PlannedDeck } from '../domain/curated-tree-import'

import { OptionSelect } from './curated-deck-form-dialog'
import { ImportFileField } from './import-file-field'

const PREVIEW_DECKS = 30
const INDENT = ['pl-0', 'pl-6', 'pl-12', 'pl-18'] as const
const EXAMPLE = '#Bộ gốc\n*Bộ con 1\n사과\tquả táo\n*Bộ con 2\n**Bộ cháu\n물\tnước'

export interface TreeImportChoice {
  decks: PlannedDeck[]
  firstLanguageId: number
  secondLanguageId: number
  sourceId: string
}

export interface CuratedTreeImportDialogProps {
  busy: boolean
  fileName: string | undefined
  rows: string[][] | null
  readFailed: boolean
  onFile: (file: File) => void
  languages: readonly LanguageOption[]
  sources: readonly ContentSource[]
  defaultLanguages: { firstLanguageId: number; secondLanguageId: number }
  onImport: (choice: TreeImportChoice) => void
  onClose: () => void
}

const nameOf = (deck: PlannedDeck) => [deck.firstName, deck.secondName].filter((part) => part !== '').join(' · ')

function TreePreview({ decks, cardTotal, skippedRows }: { decks: readonly PlannedDeck[]; cardTotal: number; skippedRows: number }) {
  const t = useT()
  const summary = [t('admin.treeImport.summary', { subDecks: decks.length - 1, cards: cardTotal }), ...(skippedRows > 0 ? [t('admin.import.blank', { count: skippedRows })] : [])].join(' · ')
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p role="status" className="type-body text-foreground">
        {summary}
      </p>
      <ul aria-label={t('admin.import.preview')} className="flex flex-col gap-2 rounded-2xl bg-muted p-4">
        {decks.slice(0, PREVIEW_DECKS).map((deck, index) => {
          const Icon = deck.cards.length > 0 ? FileTextIcon : FolderIcon
          return (
            <li key={index} className={cn('flex min-w-0 items-center gap-2', INDENT[Math.min(deck.depth, INDENT.length - 1)])}>
              <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span data-free-name="" className="min-w-0 flex-1 truncate whitespace-nowrap type-body text-foreground">
                {nameOf(deck)}
              </span>
              {deck.cards.length > 0 ? <Badge variant="secondary">{t('admin.treeImport.cards', { count: deck.cards.length })}</Badge> : null}
            </li>
          )
        })}
        {decks.length > PREVIEW_DECKS ? <li className="type-meta text-muted-foreground">{t('admin.treeImport.more', { count: decks.length - PREVIEW_DECKS })}</li> : null}
      </ul>
    </div>
  )
}

export function CuratedTreeImportDialog({ busy, fileName, rows, readFailed, onFile, languages, sources, defaultLanguages, onImport, onClose }: CuratedTreeImportDialogProps) {
  const t = useT()
  const ids = { form: useId(), first: useId(), second: useId(), source: useId() }
  const [firstLanguageId, setFirst] = useState(defaultLanguages.firstLanguageId)
  const [secondLanguageId, setSecond] = useState(defaultLanguages.secondLanguageId)
  const [sourceId, setSource] = useState('')
  const [tried, setTried] = useState(false)
  const plan = useMemo(() => (rows === null || fileName === undefined ? null : planCuratedTree(rows, fileName)), [rows, fileName])
  const languageItems = languages.map((language) => ({ value: String(language.id), label: language.name }))
  const sameLanguage = firstLanguageId === secondLanguageId
  const sourceMissing = tried && sourceId === ''
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    if (sourceId === '') {
      document.getElementById(ids.source)?.focus()
      return
    }
    if (plan !== null && plan.ok && !sameLanguage) onImport({ decks: plan.decks, firstLanguageId, secondLanguageId, sourceId })
  }
  return (
    <ResponsiveOverlay open onOpenChange={(open) => !open && !busy && onClose()}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')} className="sm:max-w-2xl">
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('admin.treeImport.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('admin.treeImport.hint')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={ids.form} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
            <FieldGroup>
              <ImportFileField fileName={fileName} readFailed={readFailed} problem={plan !== null && !plan.ok ? [t(`admin.treeImport.error.${plan.error}`), ...(plan.row > 0 ? [t('admin.treeImport.atRow', { row: plan.row })] : [])].join(' ') : null} disabled={busy} onFile={onFile} />
              {rows === null ? (
                <div className="flex min-w-0 flex-col gap-2">
                  <p className="text-pretty type-meta text-muted-foreground">{t('admin.treeImport.format')}</p>
                  <pre aria-label={t('admin.treeImport.example')} className="rounded-2xl bg-muted p-4 type-meta break-words whitespace-pre-wrap text-foreground">
                    {EXAMPLE}
                  </pre>
                </div>
              ) : null}
              {plan !== null && plan.ok ? <TreePreview decks={plan.decks} cardTotal={plan.cardTotal} skippedRows={plan.skippedRows} /> : null}
              <div className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2">
                <Field data-disabled={busy || undefined}>
                  <FieldLabel htmlFor={ids.first}>{t('admin.decks.firstLanguage')}</FieldLabel>
                  <OptionSelect id={ids.first} value={String(firstLanguageId)} items={languageItems} disabled={busy} onChange={(id) => setFirst(Number(id))} />
                </Field>
                <Field data-invalid={sameLanguage || undefined} data-disabled={busy || undefined}>
                  <FieldLabel htmlFor={ids.second}>{t('admin.decks.secondLanguage')}</FieldLabel>
                  <OptionSelect id={ids.second} value={String(secondLanguageId)} items={languageItems} invalid={sameLanguage} disabled={busy} onChange={(id) => setSecond(Number(id))} />
                  {sameLanguage ? <FieldError>{t('admin.decks.sameLanguage')}</FieldError> : null}
                </Field>
              </div>
              <Field data-invalid={sourceMissing || undefined} data-disabled={busy || undefined}>
                <FieldLabel htmlFor={ids.source}>{t('admin.decks.source')}</FieldLabel>
                <OptionSelect id={ids.source} value={sourceId === '' ? null : sourceId} items={sources.map((source) => ({ value: source.id, label: source.name }))} placeholder={t('admin.media.upload.pickSource')} invalid={sourceMissing} disabled={busy} onChange={setSource} />
                {sourceMissing ? <FieldError>{t('admin.media.upload.sourceHint')}</FieldError> : <FieldDescription>{t('admin.media.upload.sourceHint')}</FieldDescription>}
              </Field>
            </FieldGroup>
          </form>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <ResponsiveOverlayClose render={<Button type="button" variant="outline" disabled={busy} />}>{t('common.cancel')}</ResponsiveOverlayClose>
            <Button type="submit" form={ids.form} disabled={busy || plan === null || !plan.ok || sameLanguage}>
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {plan !== null && plan.ok ? t('admin.treeImport.confirm', { decks: plan.decks.length, cards: plan.cardTotal }) : t('admin.import.confirmNone')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
