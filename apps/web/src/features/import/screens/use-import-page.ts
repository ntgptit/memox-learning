import { useMemo, useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { DECK_NAME_MAX_LENGTH, InvalidDeckError, UnknownLanguageError, useDeckList } from '@/features/catalogue'
import { activeChoices, languageOptions } from '@/features/languages'
import { parseCsv } from '@/infrastructure/spreadsheet/csv-parse'
import { readImportRows } from '@/infrastructure/spreadsheet/read-table-file'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { localizeLanguageOptions } from '@/shared/lib/language-name'
import { createLogger } from '@/shared/logging/logger'

import { importCsvDeck } from '../data/csv-importer'
import { importExcelHierarchy, readHierarchyWorkbook } from '../data/excel-hierarchy'
import { buildImportPlan, columnCount, defaultMapping, type ColumnMapping } from '../domain/csv-import-plan'
import { ExcelHierarchyError } from '../domain/excel-hierarchy'
import { hierarchyOf, importProblem, isExcelFile, looksHierarchical, MAX_IMPORT_ROWS, nameFromFile, withColumnRole, type ColumnRole, type ImportProblem, type ImportStep } from './import-model'

const log = createLogger('import')
const PREVIEW_ROWS = 4
const PREVIEW_CARDS = 3
const NO_ROWS: string[][] = []

type Source = 'file' | 'paste'
interface FileData {
  name: string
  rows: string[][]
  sheet: { rows: string[][] | null; error: Error | null } | null
}

async function readFile(file: File): Promise<FileData> {
  const rows = await readImportRows(file)
  if (!isExcelFile(file.name)) return { name: file.name, rows, sheet: null }
  try {
    return { name: file.name, rows, sheet: { rows: await readHierarchyWorkbook(await file.arrayBuffer()), error: null } }
  } catch (error) {
    return { name: file.name, rows, sheet: { rows: null, error: error instanceof Error ? error : new ExcelHierarchyError(0, 'unreadable') } }
  }
}

export function useImportPage(onImported: (deckId: string) => void) {
  const t = useT()
  const toast = useToast()
  const { locale } = useIntl()
  const { state } = useAuth()
  const ownerId = state.status === 'signedIn' ? state.session.user.id : ''
  const database = useLocalDatabase()
  const list = useDeckList(database)
  const catalogue = list.status === 'ready' ? list.data : null

  const [step, setStep] = useState<ImportStep>('data')
  const [source, setSource] = useState<Source>('file')
  const [file, setFile] = useState<FileData | null>(null)
  const [reading, setReading] = useState(false)
  const [fileFailed, setFileFailed] = useState(false)
  const readRequest = useRef(0)
  const [pastedText, setPastedText] = useState('')
  const [hasHeader, setHasHeader] = useState(false)
  const [hierarchyChoice, setHierarchyChoice] = useState<boolean | null>(null)
  const [chosen, setChosen] = useState<ColumnMapping | null>(null)
  const [nameOverride, setNameOverride] = useState<string | null>(null)
  const [languages, setLanguages] = useState<{ first: string; second: string } | null>(null)
  const [attempted, setAttempted] = useState(false)
  const [importing, setImporting] = useState(false)

  const pasted = useMemo(() => parseCsv(pastedText).rows, [pastedText])
  const rows = source === 'file' ? (file?.rows ?? NO_ROWS) : pasted
  const hierarchyFound = looksHierarchical(rows)
  const hierarchyMode = hierarchyChoice ?? hierarchyFound
  const header = hasHeader && !hierarchyMode ? (rows[0] ?? null) : null
  const dataRows = hasHeader && !hierarchyMode ? rows.slice(1) : rows
  const columns = columnCount(rows)
  const mapping = chosen ?? defaultMapping(columns)
  const plan = buildImportPlan(dataRows, mapping)
  const proposedName = nameOverride ?? (source === 'file' && file !== null ? nameFromFile(file.name) : '')
  const sheet = source === 'file' ? (file?.sheet ?? null) : null
  const hierarchy = hierarchyMode ? hierarchyOf({ rows: sheet?.rows ?? rows, mapping, rootName: proposedName, fileError: sheet?.error ?? null }) : null
  const root = hierarchy?.tree?.categories[0]
  const nameReadOnly = root !== undefined && root.row !== 0
  const deckName = nameReadOnly ? root.firstName || root.secondName : proposedName

  const options = useMemo(() => {
    if (catalogue === null) return []
    const codes = new Map(catalogue.languages.map((language) => [String(language.id), language.code]))
    const pair = catalogue.pairs[0]
    const kept = new Set(pair === undefined ? [] : [String(pair.firstLanguageId), String(pair.secondLanguageId)])
    const choices = languageOptions(activeChoices(catalogue.languages, kept), locale).map((option) => ({ ...option, code: codes.get(option.id) }))
    return localizeLanguageOptions(choices, locale).map((option) => ({ value: option.id, label: option.label }))
  }, [catalogue, locale])
  const firstPair = catalogue?.pairs[0]
  const chosenLanguages = languages ?? { first: firstPair === undefined ? '' : String(firstPair.firstLanguageId), second: firstPair === undefined ? '' : String(firstPair.secondLanguageId) }
  const known = (id: string) => options.some((option) => option.value === id)
  const languagesReady = known(chosenLanguages.first) && known(chosenLanguages.second)

  const problem: ImportProblem | null = rows.length === 0 ? null : importProblem({ rows: dataRows, mapping, hierarchy, plan })
  const cards = hierarchy?.tree ? hierarchy.tree.cards : plan.ok ? plan.cards : []
  const hasData = rows.length > 0
  const current: ImportStep = hasData ? step : 'data'

  const problemText = (value: ImportProblem): string => {
    if (value.kind === 'tooManyRows') return t('import.error.tooManyRows', { max: MAX_IMPORT_ROWS, rows: value.rows })
    if (value.kind !== 'hierarchy') return t(`import.error.${value.kind}`)
    const reason = value.reason === 'sheetCount' ? t('import.hierarchy.sheets') : value.reason === 'outerWhitespace' ? t('import.hierarchy.whitespace') : value.reason === 'nameTooLong' ? t('import.hierarchy.nameTooLong', { max: DECK_NAME_MAX_LENGTH }) : t('import.hierarchy.structure')
    return t('import.hierarchy.error', { row: value.row, reason })
  }
  const summary = hierarchy?.tree
    ? t('import.hierarchy.summary', { categories: hierarchy.tree.categories.length - 1, cards: hierarchy.tree.cards.length, skipped: hierarchy.tree.skippedRows.length })
    : plan.ok && problem === null
      ? t('import.summary', { cards: plan.cards.length, skipped: plan.skippedRows })
      : null

  const freshData = () => {
    setChosen(null)
    setHasHeader(false)
    setHierarchyChoice(null)
    setNameOverride(null)
  }
  const pickFile = (picked: File) => {
    const request = ++readRequest.current
    setReading(true)
    readFile(picked).then(
      (read) => {
        if (request !== readRequest.current) return
        setFile(read)
        setFileFailed(false)
        setReading(false)
        freshData()
        if (read.rows.length > 0) setStep('columns')
      },
      (error: unknown) => {
        if (request !== readRequest.current) return
        log.warn('reading the file failed', error)
        setFileFailed(true)
        setReading(false)
      },
    )
  }

  const submit = () => {
    setAttempted(true)
    if (database === null || problem !== null || deckName.trim() === '' || !languagesReady || cards.length === 0) return
    const languageIds = { firstLanguageId: Number(chosenLanguages.first), secondLanguageId: Number(chosenLanguages.second) }
    setImporting(true)
    const work = hierarchy?.tree
      ? importExcelHierarchy(database, ownerId, hierarchy.tree, languageIds)
      : importCsvDeck(database, ownerId, { deck: { firstName: deckName.trim(), secondName: '', ...languageIds, parentId: null }, cards: plan.ok ? plan.cards : [] })
    work.then(
      (result) => {
        toast.add({ title: t('import.done', { count: result.created, name: deckName.trim() }), type: 'success' })
        onImported(result.deck.id)
      },
      (error: unknown) => {
        const knownError = error instanceof InvalidDeckError || error instanceof UnknownLanguageError
        if (!knownError) log.error('importing failed', error)
        toast.add({ title: t(knownError ? 'deck.create.invalid' : 'import.failed'), type: 'error', priority: 'high' })
        setImporting(false)
      },
    )
  }

  const stepIndex = (['data', 'columns', 'deck'] as const).indexOf(current)
  return {
    status: list.status === 'loading' ? ('loading' as const) : list.status === 'error' ? ('error' as const) : options.length === 0 ? ('noLanguages' as const) : ('ready' as const),
    step: current,
    data: {
      source,
      onSourceChange: (next: Source) => {
        setSource(next)
        freshData()
      },
      fileName: file?.name ?? null,
      reading,
      fileError: fileFailed ? t('import.fileFailed') : null,
      onFile: pickFile,
      pastedText,
      onPastedTextChange: (text: string) => {
        setPastedText(text)
        setChosen(null)
        setHierarchyChoice(null)
      },
    },
    columns: {
      dataLabel: source === 'file' && file !== null ? file.name : t('import.pasted'),
      rowCount: dataRows.length,
      onChangeData: () => setStep('data'),
      roles: Array.from({ length: columns }, (_, index): ColumnRole => (mapping.first.text === index ? 'first' : mapping.second.text === index ? 'second' : 'skip')),
      onRoleChange: (column: number, role: ColumnRole) => setChosen(withColumnRole(mapping, column, role)),
      previewRows: dataRows.slice(0, PREVIEW_ROWS),
      header,
      hasHeader,
      onHasHeaderChange: setHasHeader,
      hierarchyFound,
      hierarchyMode,
      onHierarchyModeChange: setHierarchyChoice,
    },
    deck: {
      deckName,
      onDeckNameChange: setNameOverride,
      nameReadOnly,
      maxNameLength: DECK_NAME_MAX_LENGTH,
      languages: options,
      firstLanguageId: known(chosenLanguages.first) ? chosenLanguages.first : '',
      secondLanguageId: known(chosenLanguages.second) ? chosenLanguages.second : '',
      onLanguageChange: (side: 'first' | 'second', id: string) => setLanguages({ ...chosenLanguages, [side]: id }),
      nameError: attempted && deckName.trim() === '' ? t('import.error.needName') : null,
      languageError: attempted && !languagesReady ? t('import.error.needLanguages') : null,
      previewCards: cards.slice(0, PREVIEW_CARDS).map((card) => ({ first: card.first.text, second: card.second.text })),
      previewTotal: cards.length,
    },
    problem: problem === null ? null : problemText(problem),
    summary,
    canGoOn: current === 'data' ? hasData : problem === null && cards.length > 0,
    onNext: () => setStep(stepIndex === 0 ? 'columns' : 'deck'),
    onPrevious: () => setStep(stepIndex === 2 ? 'columns' : 'data'),
    importing,
    onImport: submit,
  }
}
