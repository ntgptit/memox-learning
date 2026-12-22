import { CheckIcon, EyeIcon, EyeOffIcon, PencilIcon, PlusIcon, XIcon } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'

import { meaningIn, type DeckMatch, type EditorTerm } from '../domain/story-glossary'

import { StoryConfirmDialog } from './admin-story-dialogs'

export function BlockTerms({ text, terms, number, languageId, onAdd, onEdit, onConfirm, onRemove }: { text: string; terms: readonly EditorTerm[]; number: number; languageId: number | null; onAdd: () => void; onEdit: (termId: string) => void; onConfirm: (termId: string) => void; onRemove: (termId: string) => void }) {
  const t = useT()
  const [removing, setRemoving] = useState<{ id: string; word: string } | null>(null)
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {terms.length === 0 ? null : (
        <ul aria-label={t('admin.stories.term.list', { number })} className="flex min-w-0 flex-col divide-y divide-border">
          {terms.map((term) => {
            const word = text.slice(term.start, term.start + term.length)
            const meaning = meaningIn(term.meanings, languageId)
            return (
              <li key={term.id} className="flex min-w-0 flex-wrap items-center gap-2 py-1">
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  <span className="text-pretty break-words type-body text-foreground">
                    <strong>{word}</strong>
                    {meaning === null ? null : ` · ${meaning}`}
                  </span>
                  {term.needsReview ? <Badge variant="outline">{t('admin.stories.term.needsReview')}</Badge> : null}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {term.needsReview ? (
                    <Button variant="ghost" size="icon-sm" aria-label={t('admin.stories.term.confirm', { word })} onClick={() => onConfirm(term.id)}>
                      <CheckIcon aria-hidden="true" />
                    </Button>
                  ) : null}
                  <Button variant="ghost" size="icon-sm" aria-label={t('admin.stories.term.editWord', { word })} onClick={() => onEdit(term.id)}>
                    <PencilIcon aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={t('admin.stories.term.remove', { word })} onClick={() => setRemoving({ id: term.id, word })}>
                    <XIcon aria-hidden="true" />
                  </Button>
                </span>
              </li>
            )
          })}
        </ul>
      )}
      <Button variant="outline" size="sm" className="self-start" disabled={text.trim() === ''} onClick={onAdd}>
        <PlusIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.stories.term.add')}
      </Button>
      {removing === null ? null : (
        <StoryConfirmDialog
          title={t('admin.stories.term.removeTitle', { word: removing.word })}
          body={t('admin.stories.term.removeBody')}
          confirm={t('admin.stories.term.removeConfirm')}
          destructive
          pending={false}
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            setRemoving(null)
            onRemove(removing.id)
          }}
        />
      )}
    </div>
  )
}

export function BlockDeckMatches({ text, matches, isStale, number, languageId, busy, onToggle }: { text: string; matches: readonly DeckMatch[]; isStale: boolean; number: number; languageId: number | null; busy: boolean; onToggle: (termId: string, isDisabled: boolean) => void }) {
  const t = useT()
  if (matches.length === 0) return null
  if (isStale) return <p className="text-pretty type-meta text-muted-foreground">{t('admin.stories.match.stale')}</p>
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="type-label text-foreground">{t('admin.stories.match.heading')}</p>
      <ul aria-label={t('admin.stories.match.list', { number })} className="flex min-w-0 flex-col">
        {matches.map((match) => {
          const word = text.slice(match.start, match.start + match.length)
          return (
            <li key={match.id} className="flex min-w-0 items-center gap-2">
              <span className={match.isDisabled ? 'min-w-0 flex-1 text-pretty type-body text-muted-foreground' : 'min-w-0 flex-1 text-pretty type-body text-foreground'}>
                <strong>{word}</strong>
                {` · ${meaningIn(match.meanings, languageId) ?? ''}${match.isDisabled ? ` (${t('admin.stories.match.disabled')})` : ''}`}
              </span>
              <Button variant="ghost" size="icon-sm" disabled={busy} aria-label={t(match.isDisabled ? 'admin.stories.match.turnOn' : 'admin.stories.match.turnOff', { word })} onClick={() => onToggle(match.id, !match.isDisabled)}>
                {match.isDisabled ? <EyeIcon aria-hidden="true" /> : <EyeOffIcon aria-hidden="true" />}
              </Button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
