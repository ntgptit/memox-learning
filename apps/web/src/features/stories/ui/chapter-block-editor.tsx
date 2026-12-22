import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useId, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, FileField, SectionSurface } from '@/shared/ui'

import type { BlockKind } from '../domain/story-blocks'
import { MAX_CAPTION_LENGTH } from '../domain/story-editing'
import { BLOCK_KINDS, kindChangeDrops, type EditorBlock, type TextEditorBlock } from '../domain/story-editor-blocks'
import type { DeckMatch } from '../domain/story-glossary'
import type { EditorLanguage } from '../domain/story-languages'
import { parseMarkup } from '../domain/story-markup'

import { StoryConfirmDialog } from './admin-story-dialogs'
import { BlockDeckMatches, BlockTerms } from './chapter-block-terms'
import { StoryTextEditor } from './story-text-editor'

export interface ImageUpload {
  blockId: string | null
  uploading: boolean
  sent: number
  failure: string | null
  onFile: (blockId: string, file: File) => void
}

export interface ChapterBlockEditorProps {
  blocks: readonly EditorBlock[]
  lang: string
  problemOf: (blockId: string) => string | null
  imageUrls: Readonly<Record<string, string>>
  image: ImageUpload
  onAdd: (kind: BlockKind) => void
  onUpdate: (block: EditorBlock) => void
  onRetype: (blockId: string, kind: BlockKind) => void
  onMove: (blockId: string, delta: number) => void
  onRemove: (blockId: string) => void
  isLearnable: boolean
  language: EditorLanguage | null
  onAddTerm: (blockId: string) => void
  onEditTerm: (blockId: string, termId: string) => void
  onConfirmTerm: (blockId: string, termId: string) => void
  onRemoveTerm: (blockId: string, termId: string) => void
  deckMatchesOf: (blockId: string) => { matches: readonly DeckMatch[]; isStale: boolean }
  busy: boolean
  onToggleMatch: (termId: string, isDisabled: boolean) => void
}

function BlockHeader({ block, number, last, onRetype, onMove, onRemove }: { block: EditorBlock; number: number; last: boolean } & Pick<ChapterBlockEditorProps, 'onRetype' | 'onMove' | 'onRemove'>) {
  const t = useT()
  const kinds = BLOCK_KINDS.map((kind) => ({ value: kind, label: t(`admin.stories.block.kind.${kind}`) }))
  const [confirming, setConfirming] = useState(false)
  const [retyping, setRetyping] = useState<BlockKind | null>(null)
  const kindTrigger = useRef<HTMLButtonElement>(null)
  const chooseKind = (next: BlockKind) => (kindChangeDrops(block, next) ? setRetyping(next) : onRetype(block.id, next))
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
      <Select items={kinds} value={block.kind} onValueChange={(next: string | null) => next !== null && chooseKind(next as BlockKind)}>
        <SelectTrigger ref={kindTrigger} size="sm" aria-label={t('admin.stories.block.kindLabel', { number })} className="min-w-0 flex-1 sm:w-44 sm:flex-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {kinds.map((kind) => (
              <SelectItem key={kind.value} value={kind.value}>
                {kind.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <div className="flex shrink-0 items-center gap-2">
        <Button variant="ghost" size="icon-sm" aria-label={t('admin.stories.block.moveUp', { number })} disabled={number === 1} onClick={() => onMove(block.id, -1)}>
          <ArrowUpIcon aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={t('admin.stories.block.moveDown', { number })} disabled={last} onClick={() => onMove(block.id, 1)}>
          <ArrowDownIcon aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={t('admin.stories.block.remove', { number })} onClick={() => setConfirming(true)}>
          <Trash2Icon aria-hidden="true" />
        </Button>
      </div>
      {retyping === null ? null : (
        <StoryConfirmDialog
          title={t('admin.stories.block.retypeTitle', { number, kind: t(`admin.stories.block.kind.${retyping}`) })}
          body={t(block.kind === 'image' ? 'admin.stories.block.retypeBodyImage' : 'admin.stories.block.retypeBodyText')}
          confirm={t('admin.stories.block.retypeConfirm')}
          destructive
          pending={false}
          onClose={() => {
            setRetyping(null)
            requestAnimationFrame(() => kindTrigger.current?.focus())
          }}
          onConfirm={() => {
            setRetyping(null)
            onRetype(block.id, retyping)
            requestAnimationFrame(() => kindTrigger.current?.focus())
          }}
        />
      )}
      {confirming ? (
        <StoryConfirmDialog
          title={t('admin.stories.block.removeTitle', { number })}
          body={t('admin.stories.block.removeBody')}
          confirm={t('admin.stories.block.removeConfirm')}
          destructive
          pending={false}
          onClose={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            onRemove(block.id)
          }}
        />
      ) : null}
    </div>
  )
}

function ImageBlock({ block, number, url, image, problem, onUpdate }: { block: Extract<EditorBlock, { kind: 'image' }>; number: number; url: string | undefined; image: ImageUpload; problem: string | null; onUpdate: (block: EditorBlock) => void }) {
  const t = useT()
  const ids = { file: useId(), caption: useId() }
  const uploading = image.blockId === block.id
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {url === undefined ? null : <img src={url} alt={block.caption} className="aspect-video w-full max-w-80 rounded-2xl bg-muted object-cover" />}
      <Field data-invalid={(uploading && image.failure !== null) || undefined}>
        <FieldLabel htmlFor={ids.file}>{t('admin.stories.block.image', { number })}</FieldLabel>
        <FileField id={ids.file} accept="image/png,image/jpeg,image/webp" disabled={image.uploading} invalid={uploading && image.failure !== null} onFiles={([file]) => file !== undefined && image.onFile(block.id, file)} />
        {uploading && image.failure !== null ? (
          <FieldError>{image.failure}</FieldError>
        ) : uploading && image.uploading ? (
          <FieldDescription role="status">{t('admin.stories.field.coverUploading', { percent: image.sent })}</FieldDescription>
        ) : block.assetId === null ? null : (
          <FieldDescription>{t('admin.stories.block.imageCurrent')}</FieldDescription>
        )}
      </Field>
      <Field data-invalid={problem !== null || undefined}>
        <FieldLabel htmlFor={ids.caption}>{t('admin.stories.block.caption')}</FieldLabel>
        <Input id={ids.caption} size="compact" maxLength={MAX_CAPTION_LENGTH} autoComplete="off" value={block.caption} aria-invalid={problem !== null || undefined} onChange={(event) => onUpdate({ ...block, caption: event.target.value })} />
        {problem === null ? null : <FieldError>{problem}</FieldError>}
      </Field>
    </div>
  )
}

function TextBlock({ block, number, problem, props }: { block: TextEditorBlock; number: number; problem: string | null; props: ChapterBlockEditorProps }) {
  const t = useT()
  const ids = { text: useId(), translation: useId(), problem: useId() }
  const text = parseMarkup(block.markup).text
  const language = props.language
  const languageId = language?.id ?? null
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-col gap-2">
        <StoryTextEditor id={`${ids.text}-${block.id}`} value={block.markup} label={t('admin.stories.block.text', { number })} lang={props.lang} short={block.kind === 'heading'} invalid={problem !== null} {...(problem === null ? {} : { describedBy: ids.problem })} onChange={(markup) => props.onUpdate({ ...block, markup })} />
        {problem === null ? null : (
          <p id={ids.problem} className="type-meta text-destructive">
            {problem}
          </p>
        )}
      </div>
      {props.isLearnable ? (
        <>
          {language === null ? null : (
            <Field>
              <FieldLabel htmlFor={ids.translation}>{t('admin.stories.block.translation', { number, language: language.name })}</FieldLabel>
              <Textarea id={ids.translation} value={block.translations[String(language.id)] ?? ''} onChange={(event) => props.onUpdate({ ...block, translations: { ...block.translations, [String(language.id)]: event.target.value } })} />
            </Field>
          )}
          <BlockTerms text={text} terms={block.terms} number={number} languageId={languageId} onAdd={() => props.onAddTerm(block.id)} onEdit={(termId) => props.onEditTerm(block.id, termId)} onConfirm={(termId) => props.onConfirmTerm(block.id, termId)} onRemove={(termId) => props.onRemoveTerm(block.id, termId)} />
          <BlockDeckMatches text={text} {...props.deckMatchesOf(block.id)} number={number} languageId={languageId} busy={props.busy} onToggle={props.onToggleMatch} />
        </>
      ) : null}
    </div>
  )
}

export function ChapterBlockEditor(props: ChapterBlockEditorProps) {
  const t = useT()
  const { blocks, problemOf, imageUrls, image, onAdd, onUpdate } = props
  return (
    <div className="flex min-w-0 flex-col gap-8">
      {blocks.length === 0 ? (
        <SectionSurface surface="outlined" className="px-5 py-10 text-center">
          <p className="text-pretty type-body text-muted-foreground">{t('admin.stories.block.empty')}</p>
        </SectionSurface>
      ) : (
        <ol className="flex min-w-0 flex-col gap-4">
          {blocks.map((block, index) => {
            const number = index + 1
            const problem = problemOf(block.id)
            return (
              <li key={block.id} className="min-w-0">
                <SectionSurface radius="lg" className="flex min-w-0 flex-col gap-6 p-4 md:p-5">
                  <BlockHeader block={block} number={number} last={index === blocks.length - 1} onRetype={props.onRetype} onMove={props.onMove} onRemove={props.onRemove} />
                  {block.kind === 'divider' ? <p className="type-meta text-muted-foreground">{t('admin.stories.block.dividerNote')}</p> : null}
                  {block.kind === 'image' ? <ImageBlock block={block} number={number} url={block.assetId === null ? undefined : imageUrls[block.assetId]} image={image} problem={problem} onUpdate={onUpdate} /> : null}
                  {block.kind === 'text' || block.kind === 'heading' || block.kind === 'quote' ? <TextBlock block={block} number={number} problem={problem} props={props} /> : null}
                </SectionSurface>
              </li>
            )
          })}
        </ol>
      )}
      <ActionGroup className="gap-2">
        {BLOCK_KINDS.map((kind) => (
          <Button key={kind} variant="outline" size="sm" onClick={() => onAdd(kind)}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t(`admin.stories.block.add.${kind}`)}
          </Button>
        ))}
      </ActionGroup>
    </div>
  )
}
