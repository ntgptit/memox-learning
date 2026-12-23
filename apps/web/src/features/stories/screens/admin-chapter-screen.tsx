import { useMemo, useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useLeaveGuard } from '@/shared/hooks/use-leave-guard'
import { languageDisplayName } from '@/shared/lib/language-name'
import { activeChoices } from '@/features/languages'
import { useMediaUrls, useSingleMediaUpload } from '@/features/media'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import type { EditorChapterContent } from '../data/story-editor-rpc'
import type { ChapterTextError } from '../domain/chapter-text'
import type { BlockProblem, StoryStatus } from '../domain/story-editing'
import type { EditorLanguage } from '../domain/story-languages'
import { fromEditorBlocks, imageAssetIds, translationProgress, withDeckMatches, type EditorBlock, type TextEditorBlock } from '../domain/story-editor-blocks'
import { parseMarkup } from '../domain/story-markup'
import { useChapterBlocks, useEditorChapter } from '../hooks/use-chapter-editor'
import { exportChapterSheet, useChapterSheetImport } from '../hooks/use-chapter-sheet'
import { useDeckCardLookup } from '../hooks/use-deck-card-lookup'
import { useGlossaryTermForm } from '../hooks/use-glossary-term-form'
import { useWholeText } from '../hooks/use-whole-text'
import { usePartsOfSpeech, type PartOfSpeechOption } from '../hooks/use-parts-of-speech'
import { AdminChapterView } from '../ui/admin-chapter-view'
import { StoryConfirmDialog } from '../ui/admin-story-dialogs'
import { ChapterBlockEditor } from '../ui/chapter-block-editor'
import { ChapterSheetDialog } from '../ui/chapter-sheet-dialog'
import { ChapterWholeTextEditor } from '../ui/chapter-whole-text-editor'
import { GlossaryTermDialog } from '../ui/glossary-term-dialog'
import { ReaderBlocks } from '../ui/reader-chapter-blocks'

export function AdminChapterScreen({ storyId, chapterId }: { storyId: string; chapterId: string }) {
  const online = useOnlineStatus()
  const { state, reload } = useEditorChapter(chapterId)
  if (state.status === 'ready') return <ChapterPage key={chapterId} storyId={storyId} content={state.value} onSaved={reload} />
  const status = state.status === 'error' ? (online ? 'error' : 'offline') : 'loading'
  return <AdminChapterView status={status} storyId={storyId} chapter={null} dirty={false} blocked={false} busy={false} chapterProblems={[]} translated={null} language={null} mode={null} manageLocked={false} onRetry={reload} onSave={() => undefined} onStatus={() => undefined} onExport={() => undefined} onImport={() => undefined} editor={null} preview={null} dialogs={null} />
}

function ChapterPage({ storyId, content, onSaved }: { storyId: string; content: EditorChapterContent; onSaved: () => void }) {
  const t = useT()
  const editor = useChapterBlocks(content, onSaved)
  const whole = useWholeText({ blocks: editor.blocks, imageLabel: t('admin.stories.chapter.wholeText.imageLabel'), everPublished: content.chapter.firstPublishedAt !== null, onApply: editor.replaceBlocks, onSave: editor.save })
  const inText = whole.mode === 'text'
  const dirty = editor.dirty || whole.textDirty
  const guard = useLeaveGuard(() => dirty)
  const { locale } = useIntl()
  const languages = useMemo(() => content.translationLanguages.map((item) => ({ ...item, name: languageDisplayName(item.code, locale, item.name) })), [content.translationLanguages, locale])
  const language = languages.find((item) => item.id === editor.languageId) ?? null
  const languageName = (id: number) => languages.find((item) => item.id === id)?.name ?? String(id)
  useFrameTitle(content.chapter.title)
  const [confirming, setConfirming] = useState<StoryStatus | null>(null)
  const [importing, setImporting] = useState(false)
  const toast = useToast()
  const [termTarget, setTermTarget] = useState<{ blockId: string; termId: string | null } | null>(null)
  const partsOfSpeech = usePartsOfSpeech()
  const termBlock = termTarget === null ? null : editor.termContext(termTarget.blockId)
  const uploadingFor = useRef<string | null>(null)
  const [uploadingBlock, setUploadingBlock] = useState<string | null>(null)
  const upload = useSingleMediaUpload(
    'system',
    'image',
    (ref) => {
      if (uploadingFor.current !== null) editor.setImage(uploadingFor.current, ref)
      uploadingFor.current = null
      setUploadingBlock(null)
    },
    { module: 'stories', entityType: 'story_chapter', entityId: content.chapter.id },
  )
  const imageUrls = useMediaUrls(imageAssetIds(editor.blocks))
  const { chapter } = content
  const wording = (problem: BlockProblem) => t(`admin.stories.problem.${problem.code}`, { ...('max' in problem ? { max: problem.max } : {}), ...('languageId' in problem ? { language: languageName(problem.languageId) } : {}) })
  const problemOf = (blockId: string) => {
    const found = editor.problems.find((problem) => 'blockId' in problem && problem.blockId === blockId)
    return found === undefined ? null : wording(found)
  }
  const textError = (error: ChapterTextError) => {
    const problem = t(`admin.stories.chapter.wholeText.error.${error.code}`, 'max' in error ? { max: error.max } : {})
    return error.line === null ? problem : t('admin.stories.chapter.wholeText.errorLine', { line: error.line, problem })
  }
  const textErrors = whole.errors.map(textError)
  const progress = content.isLearnable && editor.languageId !== null ? translationProgress(editor.blocks, editor.languageId) : null
  return (
    <AdminChapterView
      status="ready"
      storyId={storyId}
      chapter={chapter}
      dirty={dirty}
      blocked={editor.problems.length > 0 || (inText && textErrors.length > 0)}
      busy={editor.busy}
      chapterProblems={editor.problems.filter((problem) => !('blockId' in problem)).map(wording)}
      translated={progress === null ? null : t('admin.stories.chapter.translated', progress)}
      language={content.isLearnable ? { languages, value: editor.languageId, onChange: editor.setLanguageId } : null}
      mode={{ value: whole.mode, blocksLocked: textErrors.length > 0, onChange: whole.setMode }}
      manageLocked={whole.textDirty}
      onRetry={onSaved}
      onSave={() => (inText ? whole.save() : void editor.save())}
      onStatus={setConfirming}
      onExport={() => void exportChapterSheet(editor.blocks, languages, content.chapter.title).catch(() => toast.add({ title: t('admin.stories.sheet.exportFailed'), type: 'error', priority: 'high' }))}
      onImport={() => setImporting(true)}
      editor={
        inText ? (
          <ChapterWholeTextEditor value={whole.text} errors={textErrors} onChange={whole.setText} />
        ) : (
          <ChapterBlockEditor
            blocks={editor.blocks}
            lang=""
            problemOf={problemOf}
            imageUrls={imageUrls}
            image={{
              blockId: uploadingBlock,
              uploading: upload.uploading,
              sent: upload.sent,
              failure: upload.failure,
              onFile: (blockId, file) => {
                uploadingFor.current = blockId
                setUploadingBlock(blockId)
                upload.upload(file)
              },
            }}
            onAdd={(kind) => editor.add(kind, null)}
            onUpdate={editor.update}
            onRetype={editor.retype}
            onMove={editor.move}
            onRemove={editor.remove}
            isLearnable={content.isLearnable}
            language={language}
            onAddTerm={(blockId) => setTermTarget({ blockId, termId: null })}
            onEditTerm={(blockId, termId) => setTermTarget({ blockId, termId })}
            onConfirmTerm={editor.confirmTerm}
            onRemoveTerm={editor.removeTerm}
            deckMatchesOf={editor.deckMatches}
            busy={editor.busy}
            onToggleMatch={editor.toggleMatch}
          />
        )
      }
      preview={
        <ReaderBlocks
          blocks={withDeckMatches(fromEditorBlocks(editor.blocks, editor.languageId), editor.freshMatches, editor.languageId)}
          lang=""
          translationLang={language?.code ?? ''}
          translationsShown
          shownParagraphs={new Set()}
          onToggleParagraph={() => undefined}
          counts={null}
          selectedId={null}
          highlightId={null}
          onOpenComments={() => undefined}
          activeTermId={null}
          floating
          onTermOpenChange={() => undefined}
          termTitle=""
          renderTerm={() => null}
          imageUrls={imageUrls}
          anchorOf={(blockId) => `preview-${blockId}`}
        />
      }
      dialogs={
        <>
          {termTarget !== null && termBlock !== null ? (
            <TermDialog
              key={`${termTarget.blockId}:${termTarget.termId ?? 'new'}`}
              storyId={storyId}
              block={termBlock}
              languages={languages}
              termId={termTarget.termId}
              partsOfSpeech={partsOfSpeech}
              onSubmit={(term) => editor.putTerm(termTarget.blockId, term)}
              onClose={() => setTermTarget(null)}
            />
          ) : null}
          {whole.pending === null ? null : (
            <StoryConfirmDialog
              title={t('admin.stories.chapter.wholeText.confirmTitle')}
              body={t('admin.stories.chapter.wholeText.confirmBody', { ...whole.pending })}
              confirm={t('admin.stories.chapter.wholeText.confirm')}
              cancel={t('admin.stories.chapter.wholeText.cancel')}
              destructive
              pending={editor.busy}
              onClose={whole.cancel}
              onConfirm={whole.confirm}
            />
          )}
          {importing ? (
            <ChapterImport
              blocks={editor.blocks}
              languages={languages}
              onApply={(blocks) => {
                editor.replaceBlocks(blocks)
                setImporting(false)
              }}
              onClose={() => setImporting(false)}
            />
          ) : null}
          {guard.blocked ? (
            <StoryConfirmDialog
              title={t('admin.stories.chapter.unsaved.title')}
              body={t('admin.stories.chapter.unsaved.description')}
              confirm={t('admin.stories.chapter.unsaved.leave')}
              cancel={t('admin.stories.chapter.unsaved.stay')}
              destructive
              pending={false}
              onClose={guard.stay}
              onConfirm={guard.leave}
            />
          ) : null}
          {confirming === null ? null : (
            <StoryConfirmDialog
              title={t('admin.stories.statusConfirmTitle')}
              body={t(`admin.stories.chapter.statusConfirm.${confirming}`)}
              confirm={t('admin.stories.statusConfirmAction')}
              destructive={confirming === 'hidden'}
              pending={editor.busy}
              onClose={() => setConfirming(null)}
              onConfirm={() => void editor.setStatus(confirming).then((ok) => ok && setConfirming(null))}
            />
          )}
        </>
      }
    />
  )
}

function TermDialog({ storyId, block, languages, termId, partsOfSpeech, onSubmit, onClose }: { storyId: string; block: TextEditorBlock; languages: readonly EditorLanguage[]; termId: string | null; partsOfSpeech: readonly PartOfSpeechOption[]; onSubmit: Parameters<typeof useGlossaryTermForm>[0]['onSubmit']; onClose: () => void }) {
  const editing = block.terms.find((term) => term.id === termId) ?? null
  const form = useGlossaryTermForm({ languages, text: parseMarkup(block.markup).text, terms: block.terms, editing, onSubmit })
  const { lookup, search } = useDeckCardLookup(storyId)
  const kept = new Set([editing?.partOfSpeechId, form.partOfSpeechId].flatMap((id) => (id == null ? [] : [String(id)])))
  return <GlossaryTermDialog form={form} partsOfSpeech={activeChoices(partsOfSpeech, kept)} lookup={lookup} onLookup={search} onClose={onClose} />
}

function ChapterImport({ blocks, languages, onApply, onClose }: { blocks: readonly EditorBlock[]; languages: readonly EditorLanguage[]; onApply: (blocks: EditorBlock[]) => void; onClose: () => void }) {
  const sheet = useChapterSheetImport(blocks, languages)
  return <ChapterSheetDialog sheet={sheet} onApply={onApply} onClose={onClose} />
}
