import { PlusIcon, SearchIcon, XIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup } from '@/shared/ui'

import type { StoryWord } from '../domain/story-words'

export interface StoryWordsPanelProps {
  status: 'notInLibrary' | 'loading' | 'empty' | 'ready'
  words: readonly StoryWord[]
  titleLang: string
  picked: ReadonlySet<string>
  shown: number
  onToggle: (key: string) => void
  onPickAll: () => void
  onPickNone: () => void
  onMore: () => void
  onAdd: () => void
}

export function StoryWordsPanel({ status, words, titleLang, picked, shown, onToggle, onPickAll, onPickNone, onMore, onAdd }: StoryWordsPanelProps) {
  const t = useT()
  const [query, setQuery] = useState('')
  if (status === 'notInLibrary') return <p className="py-6 text-muted-foreground type-body">{t('story.words.notInLibrary')}</p>
  if (status === 'empty') return <p className="py-6 text-muted-foreground type-body">{t('story.words.empty')}</p>
  if (status === 'loading') {
    return (
      <div role="status" aria-busy="true" aria-label={t('common.loading')} className="flex flex-col gap-3 py-6">
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    )
  }
  const allPicked = picked.size === words.length
  const needle = query.trim().toLocaleLowerCase()
  const visible =
    needle === ''
      ? words
      : words.filter(
          (word) =>
            word.front.toLocaleLowerCase().includes(needle) ||
            word.meaning.toLocaleLowerCase().includes(needle) ||
            (word.transcription !== null && word.transcription.toLocaleLowerCase().includes(needle)),
        )
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground type-meta">{t('story.words.hint')}</p>
      <div data-filter-bar="" className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <InputGroup size="compact" className="w-full md:max-w-80">
          <InputGroupAddon align="inline-start">
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t('story.words.searchLabel')}
            placeholder={t('story.words.searchPlaceholder')}
          />
          {query === '' ? null : (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label={t('search.clear')} onClick={() => setQuery('')}>
                <XIcon aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        <ActionGroup className="w-full min-w-0 gap-2 md:w-auto">
          <Button variant="secondary" size="default" className="grow md:grow-0" disabled={picked.size === 0} onClick={onAdd}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t('story.words.addPicked', { count: picked.size })}
          </Button>
          <Button variant="ghost" size="default" className="grow md:grow-0" onClick={allPicked ? onPickNone : onPickAll}>
            {t(allPicked ? 'story.words.pickNone' : 'story.words.pickAll')}
          </Button>
        </ActionGroup>
      </div>
      {visible.length === 0 && needle !== '' ? (
        <div className="flex flex-col items-start gap-3 py-6">
          <p className="text-muted-foreground type-body">{t('story.words.filteredEmpty')}</p>
          <Button variant="outline" size="sm" onClick={() => setQuery('')}>
            {t('story.words.clearFilter')}
          </Button>
        </div>
      ) : (
        <>
          <ul aria-label={t('story.words.list')} className="flex flex-col divide-y divide-border">
            {visible.slice(0, shown).map((word) => (
              <li key={word.key}>
                <label className="flex min-h-14 cursor-pointer items-center gap-3 py-3">
                  <Checkbox checked={picked.has(word.key)} onCheckedChange={() => onToggle(word.key)} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span lang={titleLang === '' ? undefined : titleLang} className="break-keep type-item text-foreground">
                      {word.front}
                    </span>
                    <span className="text-muted-foreground type-meta">
                      {word.transcription === null ? word.meaning : `${word.transcription} · ${word.meaning}`}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {visible.length > shown ? (
            <Button variant="outline" className="self-start" onClick={onMore}>
              {t('story.words.more', { count: Math.min(20, visible.length - shown) })}
            </Button>
          ) : null}
        </>
      )}
    </div>
  )
}
