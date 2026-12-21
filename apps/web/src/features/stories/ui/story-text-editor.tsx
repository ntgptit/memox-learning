import { LexicalComposer } from '@lexical/react/LexicalComposer'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { ContentEditable } from '@lexical/react/LexicalContentEditable'
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary'
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin'
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin'
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin'
import { FORMAT_TEXT_COMMAND, REDO_COMMAND, UNDO_COMMAND } from 'lexical'
import { BoldIcon, ItalicIcon, Redo2Icon, Undo2Icon, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import type { EditorState } from '@/shared/lib/rich-text-state'
import { cn } from '@/shared/lib/utils'
import { createLogger } from '@/shared/logging/logger'

import { markupToState, stateToMarkup } from '../domain/story-markup'

const log = createLogger('story-text-editor')

function Tool({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Button type="button" variant="quiet" size="icon-sm" aria-label={label} onClick={onPress}>
      <Icon aria-hidden="true" />
    </Button>
  )
}

function Toolbar() {
  const t = useT()
  const [editor] = useLexicalComposerContext()
  return (
    <div role="toolbar" aria-label={t('admin.stories.editor.toolbar')} className="flex items-center gap-1 border-b border-border px-2 py-1">
      <Tool icon={BoldIcon} label={t('admin.stories.editor.bold')} onPress={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'bold')} />
      <Tool icon={ItalicIcon} label={t('admin.stories.editor.italic')} onPress={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'italic')} />
      <Tool icon={Undo2Icon} label={t('admin.stories.editor.undo')} onPress={() => editor.dispatchCommand(UNDO_COMMAND, undefined)} />
      <Tool icon={Redo2Icon} label={t('admin.stories.editor.redo')} onPress={() => editor.dispatchCommand(REDO_COMMAND, undefined)} />
    </div>
  )
}

export interface StoryTextEditorProps {
  id: string
  value: string
  onChange: (markup: string) => void
  label: string
  lang: string
  short?: boolean
  invalid?: boolean
  describedBy?: string
}

export function StoryTextEditor({ id, value, onChange, label, lang, short = false, invalid = false, describedBy }: StoryTextEditorProps) {
  const initialConfig = useMemo(
    () => ({
      namespace: `story-block-${id}`,
      editorState: JSON.stringify(markupToState(value)),
      theme: { text: { italic: 'italic' }, paragraph: 'min-h-6' },
      onError: (error: Error) => log.warn('the story text editor failed', error),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id],
  )
  return (
    <LexicalComposer initialConfig={initialConfig}>
      <div
        data-slot="story-text-editor"
        data-invalid={invalid ? '' : undefined}
        className={cn('flex min-w-0 flex-col rounded-2xl border border-field-edge bg-secondary focus-within:border-ring focus-within:bg-card focus-within:ring-4 focus-within:ring-ring/15', invalid && 'border-destructive')}
      >
        <Toolbar />
        <RichTextPlugin
          contentEditable={
            <ContentEditable
              id={id}
              lang={lang}
              aria-label={label}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              className={cn('px-4 py-3 text-pretty type-input text-foreground break-keep outline-none', short ? 'min-h-12' : 'min-h-24')}
            />
          }
          ErrorBoundary={LexicalErrorBoundary}
        />
        <HistoryPlugin />
        <OnChangePlugin ignoreSelectionChange onChange={(state) => onChange(stateToMarkup(state.toJSON() as unknown as EditorState))} />
      </div>
    </LexicalComposer>
  )
}
