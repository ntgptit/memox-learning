import { useId } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, FileField } from '@/shared/ui'

import type { ChapterSheetError } from '../domain/chapter-sheet'
import type { EditorBlock } from '../domain/story-editor-blocks'
import type { ChapterSheetImport } from '../hooks/use-chapter-sheet'

const SHOWN_ERRORS = 20

export function ChapterSheetDialog({ sheet, onApply, onClose }: { sheet: ChapterSheetImport; onApply: (blocks: EditorBlock[]) => void; onClose: () => void }) {
  const t = useT()
  const fileId = useId()
  const result = sheet.result
  const errorText = (error: ChapterSheetError) => t(`admin.stories.sheet.error.${error.code}`, { row: 'row' in error ? error.row : 0, language: 'language' in error ? error.language : '' })
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t('common.close')} className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('admin.stories.sheet.title')}</DialogTitle>
          <DialogDescription>{t('admin.stories.sheet.hint')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="flex min-w-0 flex-col gap-6">
            <Field data-invalid={sheet.readFailed || undefined}>
              <FieldLabel htmlFor={fileId}>{t('admin.stories.sheet.file')}</FieldLabel>
              <FileField id={fileId} accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" invalid={sheet.readFailed} onFiles={([file]) => file !== undefined && sheet.choose(file)} />
            </Field>
            {sheet.readFailed ? (
              <Alert variant="destructive">
                <AlertTitle>{t('admin.stories.sheet.readFailed')}</AlertTitle>
              </Alert>
            ) : null}
            {result !== null && !result.ok ? (
              <Alert variant="destructive">
                <AlertTitle>{t('admin.stories.sheet.failed')}</AlertTitle>
                <AlertDescription>
                  <ul className="flex flex-col gap-1">
                    {result.errors.slice(0, SHOWN_ERRORS).map((error, index) => (
                      <li key={index}>{errorText(error)}</li>
                    ))}
                    {result.errors.length > SHOWN_ERRORS ? <li>{t('admin.stories.sheet.moreErrors', { count: result.errors.length - SHOWN_ERRORS })}</li> : null}
                  </ul>
                </AlertDescription>
              </Alert>
            ) : null}
            {result !== null && result.ok ? (
              <div role="status" className="flex min-w-0 flex-col gap-1 type-body text-foreground">
                <p>{t('admin.stories.sheet.summary', { kept: result.summary.kept, added: result.summary.added, removed: result.summary.removed })}</p>
                {result.summary.languages.length > 0 ? <p className="text-muted-foreground">{t('admin.stories.sheet.languages', { languages: result.summary.languages.join(', ') })}</p> : null}
                {result.summary.ignoredColumns.length > 0 ? <p className="text-muted-foreground">{t('admin.stories.sheet.ignoredColumns', { columns: result.summary.ignoredColumns.join(', ') })}</p> : null}
              </div>
            ) : null}
          </div>
        </DialogBody>
        <DialogFooter>
          <ActionGroup className="sm:justify-end">
            <DialogClose render={<Button variant="outline" />}>{t('common.cancel')}</DialogClose>
            {result !== null && result.ok ? <Button onClick={() => onApply(result.blocks)}>{t('admin.stories.sheet.apply')}</Button> : null}
          </ActionGroup>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
