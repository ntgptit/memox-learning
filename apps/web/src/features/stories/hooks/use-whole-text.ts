import { useDeferredValue, useMemo, useState } from 'react'

import { applyChapterText, chapterToText, type ChapterEditMode, type ChapterImages, type ChapterTextError, type ChapterTextResult, type ChapterTextSummary } from '../domain/chapter-text'
import type { EditorBlock } from '../domain/story-editor-blocks'

type Applied = Extract<ChapterTextResult, { ok: true }>
type After = 'blocks' | 'save'

interface Source {
  text: string
  base: string
  images: ChapterImages
}

export interface WholeTextOptions {
  blocks: readonly EditorBlock[]
  imageLabel: string
  everPublished: boolean
  onApply: (blocks: EditorBlock[]) => void
  onSave: (blocks: EditorBlock[] | undefined) => Promise<boolean>
}

const NO_IMAGES: ChapterImages = {}

function newBlockId(): string {
  return crypto.randomUUID()
}

export function useWholeText({ blocks, imageLabel, everPublished, onApply, onSave }: WholeTextOptions) {
  const [source, setSource] = useState<Source | null>(() => (blocks.length === 0 ? { text: '', base: '', images: NO_IMAGES } : null))
  const [pending, setPending] = useState<{ after: After; result: Applied } | null>(null)
  const text = source?.text ?? ''
  const images = source?.images ?? NO_IMAGES
  const inText = source !== null
  const deferredText = useDeferredValue(text)
  const preview = useMemo(() => (inText ? applyChapterText(blocks, deferredText, images, newBlockId) : null), [inText, blocks, deferredText, images])
  const errors: ChapterTextError[] = preview !== null && !preview.ok ? preview.errors : []

  const finish = (after: After, result: Applied) => {
    if (after === 'blocks') {
      if (result.changed) onApply(result.blocks)
      setSource(null)
      return
    }
    const savedText = text
    void onSave(result.changed ? result.blocks : undefined).then((ok) => {
      if (ok) setSource((current) => (current === null ? null : { ...current, base: savedText }))
    })
  }

  const request = (after: After) => {
    if (source === null) return
    const result = applyChapterText(blocks, source.text, source.images, newBlockId)
    if (!result.ok) return
    const asks = result.summary.removed > 0 && (result.dropsData || everPublished)
    if (asks) setPending({ after, result })
    else finish(after, result)
  }

  const summary: ChapterTextSummary | null = pending === null ? null : { ...pending.result.summary }

  return {
    mode: (inText ? 'text' : 'blocks') as ChapterEditMode,
    text,
    errors,
    textDirty: source !== null && source.text !== source.base,
    setText: (next: string) => setSource((current) => (current === null ? current : { ...current, text: next })),
    setMode: (mode: ChapterEditMode) => {
      if (mode === 'blocks') {
        request('blocks')
        return
      }
      if (source !== null) return
      const written = chapterToText(blocks, imageLabel)
      setSource({ text: written.text, base: written.text, images: written.images })
    },
    save: () => request('save'),
    pending: summary,
    confirm: () => {
      if (pending === null) return
      setPending(null)
      finish(pending.after, pending.result)
    },
    cancel: () => setPending(null),
  }
}
