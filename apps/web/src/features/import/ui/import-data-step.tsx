import { FileUpIcon } from 'lucide-react'
import { useId, useState, type DragEvent } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { FileField, SectionSurface } from '@/shared/ui'

export type ImportSource = 'file' | 'paste'

export interface ImportDataStepProps {
  source: ImportSource
  onSourceChange: (source: ImportSource) => void
  fileName: string | null
  reading: boolean
  fileError: string | null
  onFile: (file: File) => void
  pastedText: string
  onPastedTextChange: (text: string) => void
}

const ACCEPT = '.csv,.tsv,.txt,.xlsx,.xls,text/csv,text/tab-separated-values,text/plain'

export function ImportDataStep({ source, onSourceChange, fileName, reading, fileError, onFile, pastedText, onPastedTextChange }: ImportDataStepProps) {
  const t = useT()
  const [dragging, setDragging] = useState(false)
  const pasteId = useId()
  const hintId = useId()

  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file !== undefined) onFile(file)
  }

  return (
    <SectionSurface className="p-4 md:p-8">
      <Tabs value={source} onValueChange={(next: ImportSource) => onSourceChange(next)} className="gap-6">
        <TabsList aria-label={t('import.source.label')} className="grid w-full grid-cols-2 sm:w-fit">
          <TabsTrigger value="file">{t('import.source.file')}</TabsTrigger>
          <TabsTrigger value="paste">{t('import.source.paste')}</TabsTrigger>
        </TabsList>
        <TabsContent value="file" className="flex flex-col gap-4">
          <div
            data-part="drop"
            data-dragging={dragging || undefined}
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
            className="flex flex-col items-center gap-4 rounded-box border-2 border-dashed border-field-edge bg-surface-tint/60 px-4 py-8 text-center motion-safe:transition motion-safe:duration-150 motion-safe:ease-out hover:border-primary/60 data-dragging:border-primary data-dragging:bg-accent/40 md:px-6 md:py-10"
          >
            <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-2xl bg-pillar-vocab text-pillar-vocab-foreground">
              <FileUpIcon className="size-7" />
            </span>
            <div className="flex flex-col gap-1">
              <p className="type-body text-balance text-foreground">{dragging ? t('import.drop.release') : fileName === null ? t('import.drop.title') : fileName}</p>
              <p id={hintId} className="type-meta text-pretty text-muted-foreground">
                {fileName === null ? t('import.fileHint') : t('import.drop.replace')}
              </p>
            </div>
            <FileField accept={ACCEPT} size="lg" name="hidden" label={t('import.file')} busy={reading} disabled={reading} aria-describedby={hintId} onFiles={([file]) => file !== undefined && onFile(file)} />
          </div>
          {fileError === null ? null : (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{fileError}</AlertDescription>
            </Alert>
          )}
        </TabsContent>
        <TabsContent value="paste">
          <Field>
            <FieldLabel htmlFor={pasteId}>{t('import.paste')}</FieldLabel>
            <Textarea id={pasteId} rows={8} value={pastedText} onChange={(event) => onPastedTextChange(event.target.value)} spellCheck={false} />
            <FieldDescription>{t('import.pasteHint')}</FieldDescription>
          </Field>
        </TabsContent>
      </Tabs>
    </SectionSurface>
  )
}
