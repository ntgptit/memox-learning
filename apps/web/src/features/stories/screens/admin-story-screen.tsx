import { useState } from 'react'

import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useMediaUrls, useSingleMediaUpload } from '@/features/media'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import type { EditorStory, StoryDraft } from '../data/story-editor-rpc'
import type { StoryStatus } from '../domain/story-editing'
import { removedLanguageIds } from '../domain/story-languages'
import { useAdminStory, type StoryOptions } from '../hooks/use-admin-story'
import { useStoryCommands } from '../hooks/use-story-commands'
import { AdminChapterList, type ChapterCommand } from '../ui/admin-chapter-list'
import { ChapterTitleDialog, PublishStoryDialog, StoryConfirmDialog } from '../ui/admin-story-dialogs'
import { AdminStoryDecks } from '../ui/admin-story-decks'
import { AdminStoryInfoForm } from '../ui/admin-story-info-form'
import { AdminStoryView } from '../ui/admin-story-view'

type Pending = { kind: 'add' } | { kind: 'removeLanguages'; ids: number[] } | { kind: 'deleteStory' } | { kind: 'storyStatus'; status: StoryStatus } | ChapterCommand

export function AdminStoryScreen({ storyId, onDeleted }: { storyId: string; onDeleted: () => void }) {
  const online = useOnlineStatus()
  const { story, reload, options, busy, run } = useAdminStory(storyId)
  if (story.status === 'ready' && options.status === 'ready') return <StoryPage key={storyId} story={story.value} options={options.value} busy={busy} run={run} onDeleted={onDeleted} />
  const failed = story.status === 'error' || options.status === 'error'
  return <AdminStoryView status={failed ? (online ? 'error' : 'offline') : 'loading'} story={null} busy={false} onRetry={reload} onStatus={() => undefined} onDelete={() => undefined} form={null} chapters={null} decks={null} dialogs={null} />
}

function StoryPage({ story, options, busy, run, onDeleted }: { story: EditorStory; options: StoryOptions; busy: boolean; run: Parameters<typeof useStoryCommands>[1]; onDeleted: () => void }) {
  const t = useT()
  const commands = useStoryCommands(story.draft.id, run)
  useFrameTitle(story.draft.title)
  const [draft, setDraft] = useState<StoryDraft & { id: string }>(story.draft)
  const [titleMissing, setTitleMissing] = useState(false)
  const [translationMissing, setTranslationMissing] = useState(false)
  const [illustrationKey, setIllustrationKey] = useState(story.illustrationKey)
  const [pending, setPending] = useState<Pending | null>(null)
  const close = () => setPending(null)
  const cover = useSingleMediaUpload('system', 'image', (ref) => setDraft((current) => ({ ...current, coverAssetId: ref.id })), { module: 'stories', entityType: 'story', entityId: story.draft.id })
  const urls = useMediaUrls(draft.coverAssetId === null ? [] : [draft.coverAssetId])
  const onCommand = (command: ChapterCommand) => {
    if (command.kind === 'move') void commands.moveChapter(command.chapter, command.position)
    else setPending(command)
  }
  const languageName = (id: number) => options.languages.find((language) => language.id === id)?.name ?? String(id)
  const saveInfo = () => void commands.saveInfo({ ...draft, title: draft.title.trim(), description: draft.description.trim() }, story.status, { key: illustrationKey, stored: story.illustrationKey })
  const after = (done: Promise<boolean>, then?: () => void) => void done.then((ok) => ok && (then ?? close)())

  const dialog = (() => {
    if (pending === null) return null
    switch (pending.kind) {
      case 'removeLanguages':
        return (
          <StoryConfirmDialog
            title={t('admin.stories.removeLanguages.title')}
            body={t('admin.stories.removeLanguages.description', { languages: pending.ids.map(languageName).join(', ') })}
            confirm={t('admin.stories.removeLanguages.confirm')}
            destructive
            pending={busy}
            onClose={close}
            onConfirm={() => {
              close()
              saveInfo()
            }}
          />
        )
      case 'add':
        return <ChapterTitleDialog initial={null} pending={busy} onClose={close} onSubmit={(title) => after(commands.addChapter(title))} />
      case 'rename':
        return <ChapterTitleDialog initial={pending.chapter.title} pending={busy} onClose={close} onSubmit={(title) => after(commands.renameChapter(pending.chapter, title))} />
      case 'delete':
        return <StoryConfirmDialog title={t('admin.stories.chapter.deleteTitle')} body={t('admin.stories.chapter.deleteBody')} confirm={t('admin.stories.chapter.delete')} destructive pending={busy} onClose={close} onConfirm={() => after(commands.deleteChapter(pending.chapter))} />
      case 'status':
        return (
          <StoryConfirmDialog
            title={t('admin.stories.statusConfirmTitle')}
            body={t(`admin.stories.chapter.statusConfirm.${pending.status}`)}
            confirm={t('admin.stories.statusConfirmAction')}
            pending={busy}
            onClose={close}
            onConfirm={() => after(commands.setChapterStatus(pending.chapter, pending.status))}
          />
        )
      case 'storyStatus':
        if (pending.status === 'published') {
          return (
            <PublishStoryDialog
              body={t('admin.stories.statusConfirm.published')}
              draftChapters={story.chapters.filter((chapter) => chapter.status === 'draft').length}
              pending={busy}
              onClose={close}
              onConfirm={(withChapters) => after(commands.setStatus('published', story.draft.coverAssetId, withChapters))}
            />
          )
        }
        return (
          <StoryConfirmDialog
            title={t('admin.stories.statusConfirmTitle')}
            body={t(`admin.stories.statusConfirm.${pending.status}`)}
            confirm={t('admin.stories.statusConfirmAction')}
            destructive={pending.status === 'hidden'}
            pending={busy}
            onClose={close}
            onConfirm={() => after(commands.setStatus(pending.status, story.draft.coverAssetId))}
          />
        )
      case 'deleteStory':
        return (
          <StoryConfirmDialog
            title={t('admin.stories.deleteTitle')}
            body={t(story.firstPublishedAt === null ? 'admin.stories.deleteBodyDraft' : 'admin.stories.deleteBodyPublished')}
            confirm={t('admin.stories.delete')}
            destructive
            pending={busy}
            onClose={close}
            onConfirm={() => void commands.remove(onDeleted)}
          />
        )
    }
  })()

  return (
    <AdminStoryView
      status="ready"
      story={story}
      busy={busy}
      onRetry={() => undefined}
      onStatus={(status) => setPending({ kind: 'storyStatus', status })}
      onDelete={() => setPending({ kind: 'deleteStory' })}
      form={
        <AdminStoryInfoForm
          draft={draft}
          onChange={(next) => {
            setDraft(next)
            if (next.title.trim() !== '') setTitleMissing(false)
            if (!next.isLearnable || next.translationLanguageIds.length > 0) setTranslationMissing(false)
          }}
          options={options}
          coverUrl={draft.coverAssetId === null ? undefined : urls[draft.coverAssetId]}
          cover={{ uploading: cover.uploading, sent: cover.sent, failure: cover.failure, onFile: cover.upload }}
          illustrationKey={illustrationKey}
          onIllustrationChange={setIllustrationKey}
          busy={busy}
          titleMissing={titleMissing}
          translationMissing={translationMissing}
          onSave={() => {
            if (draft.title.trim() === '') {
              setTitleMissing(true)
              return
            }
            if (draft.isLearnable && draft.translationLanguageIds.length === 0) {
              setTranslationMissing(true)
              return
            }
            const removed = removedLanguageIds(story.draft.translationLanguageIds, draft.translationLanguageIds)
            if (removed.length > 0) setPending({ kind: 'removeLanguages', ids: removed })
            else saveInfo()
          }}
        />
      }
      chapters={<AdminChapterList storyId={story.draft.id} chapters={story.chapters} busy={busy} onAdd={() => setPending({ kind: 'add' })} onCommand={onCommand} />}
      decks={<AdminStoryDecks decks={story.decks} languages={options.languages} isLearnable={story.draft.isLearnable} busy={busy} onChange={(deckIds) => void commands.setDecks(deckIds)} />}
      dialogs={dialog}
    />
  )
}
