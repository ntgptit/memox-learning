import { LexicalComposer } from '@lexical/react/LexicalComposer'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { ContentEditable } from '@lexical/react/LexicalContentEditable'
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary'
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin'
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin'
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin'
import { FORMAT_TEXT_COMMAND } from 'lexical'
import { UnderlineIcon } from 'lucide-react'
import { useMemo } from 'react'

import { FieldLabel } from '@/components/ui/field'
import { Button } from '@/components/ui/button'
import { examTextToState, stateToExamText } from '@/features/exam-authoring'
import type { EditorState } from '@/shared/lib/rich-text-state'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('exam-text-editor')

function UnderlineTool({ disabled }: { disabled: boolean }) {
  const t = useT()
  const [editor] = useLexicalComposerContext()
  return (
    <Button type="button" variant="quiet" size="icon-sm" disabled={disabled} title={t('admin.exams.author.question.underlineHint')} aria-keyshortcuts="Control+U Meta+U" onMouseDown={(event) => event.preventDefault()} aria-label={t('exam.authoring.underline')} onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'underline')}>
      <UnderlineIcon aria-hidden="true" />
    </Button>
  )
}

export interface ExamTextEditorProps {
  id: string
  value: string
  onChange: (text: string) => void
  label: string
  disabled?: boolean
  lang?: string
  inlineLabel?: boolean
  invalid?: boolean
  describedBy?: string
}

export function ExamTextEditor({ id, value, onChange, label, disabled = false, lang = 'ko', invalid = false, inlineLabel = false, describedBy }: ExamTextEditorProps) {
  const initialConfig = useMemo(
    () => ({
      namespace: `exam-text-${id}`,
      editable: !disabled,
      editorState: JSON.stringify(examTextToState(value)),
      theme: { text: { underline: 'underline' }, paragraph: 'min-h-6' },
      onError: (error: Error) => log.warn('the exam text editor failed', error),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id],
  )
  return (
    <LexicalComposer initialConfig={initialConfig}>
      {inlineLabel && (
        <div className="flex items-center justify-between gap-2">
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <UnderlineTool disabled={disabled} />
        </div>
      )}
      <div
        data-slot="exam-text-editor"
        data-invalid={invalid ? '' : undefined}
        className={cn(
          'flex grow flex-col rounded-2xl border border-field-edge bg-secondary focus-within:bg-card',
          invalid && 'border-destructive',
          disabled && 'opacity-50',
        )}
      >
        {!inlineLabel && (
          <div className="flex items-center gap-1 border-b border-border px-2 py-1">
            <UnderlineTool disabled={disabled} />
          </div>
        )}
        <RichTextPlugin
          contentEditable={
            <ContentEditable
              id={id}
              lang={lang}
              aria-label={label}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              className="min-h-24 grow px-4 py-3 type-input text-foreground break-keep"
            />
          }
          ErrorBoundary={LexicalErrorBoundary}
        />
        <HistoryPlugin />
        <OnChangePlugin ignoreSelectionChange onChange={(state) => onChange(stateToExamText(state.toJSON() as unknown as EditorState))} />
      </div>
    </LexicalComposer>
  )
}
