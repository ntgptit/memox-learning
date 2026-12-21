import { BookOpenIcon, ChevronLeftIcon, FileCodeIcon, HeadphonesIcon, PencilIcon, PlusIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useT } from '@/shared/hooks/use-t'
import { languageDisplayName } from '@/shared/lib/language-name'
import { ActionGroup, adminPageVariants, AppLink } from '@/shared/ui'

import type {
  AdminEbookChapterRow,
  AdminEbookDetailData,
  AdminEbookStatus,
} from '../domain/ebook-admin-models'

const STATUSES: readonly AdminEbookStatus[] = ['draft', 'published', 'archived']

export interface AdminEbookDetailViewProps {
  status: 'loading' | 'ready' | 'notFound' | 'error'
  data: AdminEbookDetailData | null
  busy: boolean
  onRetry: () => void
  onEditBook: () => void
  onSetTranslationLanguage: (languageId: number, nextStatus: AdminEbookStatus, position: number) => void
  onNewChapter: () => void
  onEditChapter: (chapter: AdminEbookChapterRow) => void
  dialog: ReactNode
}

function statusVariant(status: AdminEbookStatus): 'secondary' | 'outline' | 'accent' {
  if (status === 'published') return 'accent'
  if (status === 'archived') return 'outline'
  return 'secondary'
}

export function AdminEbookDetailView({
  status,
  data,
  busy,
  onRetry,
  onEditBook,
  onSetTranslationLanguage,
  onNewChapter,
  onEditChapter,
  dialog,
}: AdminEbookDetailViewProps) {
  const t = useT()
  const { locale } = useIntl()
  const [newLangId, setNewLangId] = useState('')

  if (status === 'loading') {
    return (
      <div className={adminPageVariants()}>
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className={adminPageVariants()}>
        <Alert variant="destructive">
          <AlertTitle>{t('ebooks.admin.title')}</AlertTitle>
          <AlertDescription>{t('ebooks.admin.loadError')}</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={onRetry}>{t('ebooks.shelf.retry')}</Button>
          </AlertAction>
        </Alert>
      </div>
    )
  }

  if (status === 'notFound' || data === null || data.book === null) {
    return (
      <div className={adminPageVariants()}>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookOpenIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{t('ebooks.admin.notFoundTitle')}</EmptyTitle>
            <EmptyDescription>{t('ebooks.admin.notFoundBody')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <AppLink to="/admin/ebooks" className={buttonVariants({ variant: 'default', size: 'default' })}>
              {t('ebooks.admin.backToList')}
            </AppLink>
          </EmptyContent>
        </Empty>
      </div>
    )
  }

  const { book, series, translations, chapters, languages } = data
  const configuredLangIds = new Set(translations.map((row) => row.languageId))
  const availableLangItems = languages
    .filter((lang) => !configuredLangIds.has(lang.id))
    .map((lang) => ({ value: String(lang.id), label: languageDisplayName(lang.code, locale, lang.name) }))
  const langLabel = (id: number) => {
    const found = languages.find((lang) => lang.id === id)
    return found === undefined ? String(id) : languageDisplayName(found.code, locale, found.name)
  }
  const statusItems = STATUSES.map((value) => ({ value, label: t(`ebooks.admin.status.${value}`) }))
  const selectedNewLang = availableLangItems.some((item) => item.value === newLangId)
    ? newLangId
    : (availableLangItems[0]?.value ?? '')

  return (
    <div className={adminPageVariants()}>
      <AppLink
        to="/admin/ebooks"
        className="inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground"
      >
        <ChevronLeftIcon aria-hidden="true" className="size-4" />
        {t('ebooks.admin.backToList')}
      </AppLink>

      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          {series !== null ? <p className="type-label text-muted-foreground">{series.title}</p> : null}
          <h1 data-free-name="" className="text-balance type-title text-foreground">{book.title}</h1>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge variant={statusVariant(book.status)}>{t(`ebooks.admin.status.${book.status}`)}</Badge>
            <span className="type-meta text-muted-foreground">
              {[book.level, book.templateKey, t(`ebooks.admin.access.${book.accessMode}`), langLabel(book.sourceLanguageId)]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        </div>
        <ActionGroup>
          <Button type="button" variant="outline" onClick={onEditBook}>
            <PencilIcon data-icon="inline-start" aria-hidden="true" />
            {t('ebooks.admin.editBook')}
          </Button>
          <AppLink to="/admin/ebooks/$ebookId/audio" params={{ ebookId: book.id }} className={buttonVariants({ variant: 'outline', size: 'default' })}>
            <HeadphonesIcon data-icon="inline-start" aria-hidden="true" />
            {t('ebooks.admin.openAudio')}
          </AppLink>
          <Button type="button" onClick={onNewChapter}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t('ebooks.admin.detail.newChapter')}
          </Button>
        </ActionGroup>
      </header>

      <section aria-labelledby="admin-ebook-translations" className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-raised p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="admin-ebook-translations" className="type-heading text-foreground">
            {t('ebooks.admin.detail.translationsTitle')}
          </h2>
          {availableLangItems.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Select items={availableLangItems} value={selectedNewLang} onValueChange={(next: string | null) => { if (next !== null) setNewLangId(next) }}>
                <SelectTrigger size="sm" aria-label={t('ebooks.admin.detail.addLanguage')} className="min-w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {availableLangItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || selectedNewLang === ''}
                onClick={() => onSetTranslationLanguage(Number(selectedNewLang), 'draft', translations.length + 1)}
              >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                {t('ebooks.admin.detail.addLanguage')}
              </Button>
            </div>
          ) : null}
        </div>

        {translations.length === 0 ? (
          <p className="type-meta text-muted-foreground">{t('ebooks.admin.detail.translationsEmpty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {translations.map((row) => (
              <li key={row.languageId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3">
                <div className="flex items-center gap-2">
                  <span className="type-item text-foreground">{langLabel(row.languageId)}</span>
                  <Badge variant={statusVariant(row.status)}>{t(`ebooks.admin.status.${row.status}`)}</Badge>
                </div>
                <Select
                  items={statusItems}
                  value={row.status}
                  onValueChange={(next: string | null) => {
                    if (next !== null && next !== row.status) {
                      onSetTranslationLanguage(row.languageId, next as AdminEbookStatus, row.position)
                    }
                  }}
                >
                  <SelectTrigger size="sm" aria-label={langLabel(row.languageId)} className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {statusItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="admin-ebook-chapters" className="flex flex-col gap-3">
        <h2 id="admin-ebook-chapters" className="type-heading text-foreground">
          {t('ebooks.admin.detail.chaptersTitle')}
        </h2>
        {chapters.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t('ebooks.admin.detail.chaptersTitle')}</EmptyTitle>
              <EmptyDescription>{t('ebooks.admin.detail.chaptersEmpty')}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <ul className="flex flex-col gap-3 md:hidden">
              {chapters.map((chapter) => (
                <li key={chapter.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface-raised p-4">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{t('ebooks.detail.chapterNumber', { number: chapter.chapterNumber })}</Badge>
                      <Badge variant={statusVariant(chapter.status)}>{t(`ebooks.admin.status.${chapter.status}`)}</Badge>
                      {chapter.pageLabelRange !== '' ? (
                        <span className="type-meta text-muted-foreground">{chapter.pageLabelRange}</span>
                      ) : null}
                    </div>
                    <span data-free-name="" className="type-item text-foreground">{chapter.title}</span>
                    <span className="type-meta text-muted-foreground">
                      {chapter.publishedRevisionNumber !== null
                        ? t('ebooks.admin.detail.publishedRev', { rev: chapter.publishedRevisionNumber })
                        : t('ebooks.admin.detail.unpublished')}
                    </span>
                  </div>
                  <ActionGroup>
                    <Button type="button" size="sm" variant="outline" onClick={() => onEditChapter(chapter)}>
                      {t('ebooks.admin.edit')}
                    </Button>
                    <AppLink
                      to="/admin/ebooks/$ebookId/chapters/$chapterId"
                      params={{ ebookId: book.id, chapterId: chapter.id }}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      <FileCodeIcon data-icon="inline-start" aria-hidden="true" />
                      {t('ebooks.admin.detail.openStudio')}
                    </AppLink>
                  </ActionGroup>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto scrollbar-none rounded-2xl border border-border bg-surface-raised md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('ebooks.admin.detail.colNumber')}</TableHead>
                    <TableHead>{t('ebooks.admin.detail.colTitle')}</TableHead>
                    <TableHead>{t('ebooks.admin.detail.colPages')}</TableHead>
                    <TableHead>{t('ebooks.admin.col.status')}</TableHead>
                    <TableHead>{t('ebooks.admin.detail.colRevision')}</TableHead>
                    <TableHead className="text-right">{t('ebooks.admin.col.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {chapters.map((chapter) => (
                    <TableRow key={chapter.id}>
                      <TableCell>{t('ebooks.detail.chapterNumber', { number: chapter.chapterNumber })}</TableCell>
                      <TableCell>
                        <AppLink
                          to="/admin/ebooks/$ebookId/chapters/$chapterId"
                          params={{ ebookId: book.id, chapterId: chapter.id }}
                          data-free-name=""
                          className="type-item text-foreground underline-offset-4 hover:underline"
                        >
                          {chapter.title}
                        </AppLink>
                      </TableCell>
                      <TableCell>{chapter.pageLabelRange || '—'}</TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(chapter.status)}>{t(`ebooks.admin.status.${chapter.status}`)}</Badge>
                      </TableCell>
                      <TableCell>
                        {chapter.publishedRevisionNumber !== null
                          ? t('ebooks.admin.detail.publishedRev', { rev: chapter.publishedRevisionNumber })
                          : t('ebooks.admin.detail.unpublished')}
                      </TableCell>
                      <TableCell className="text-right">
                        <ActionGroup className="justify-end">
                          <Button type="button" size="sm" variant="outline" onClick={() => onEditChapter(chapter)}>
                            {t('ebooks.admin.edit')}
                          </Button>
                          <AppLink
                            to="/admin/ebooks/$ebookId/chapters/$chapterId"
                            params={{ ebookId: book.id, chapterId: chapter.id }}
                            className={buttonVariants({ variant: 'outline', size: 'sm' })}
                          >
                            <FileCodeIcon data-icon="inline-start" aria-hidden="true" />
                            {t('ebooks.admin.detail.openStudio')}
                          </AppLink>
                        </ActionGroup>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      {dialog}
    </div>
  )
}
