import { ChevronDownIcon, ChevronRightIcon, MessageCircleIcon, SearchIcon, WifiOffIcon, XIcon } from 'lucide-react'
import { useId, useState } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { AppLink, SettingsGroup, SettingsGroupLabel, SettingsRowIcon, SettingsRowItem, SettingsRowText } from '@/shared/ui'

import { helpTopicIcon } from './help-topic-icons'

export interface HelpViewProps {
  topics: readonly { id: string; title: MessageId; body: MessageId }[]
  firstTopic: string
  chatEnabled: boolean
}

const RELATED_SETTINGS = [
  { group: 'learning', label: 'settings.tab.learning' },
  { group: 'review', label: 'settings.tab.review' },
  { group: 'notifications', label: 'settings.tab.notifications' },
] as const

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/đ/g, 'd')
}

export function HelpView({ topics, firstTopic, chatEnabled }: HelpViewProps) {
  const t = useT()
  const searchId = useId()
  const [query, setQuery] = useState('')
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set([firstTopic]))
  const needle = normalize(query.trim())
  const filtered =
    needle === ''
      ? topics
      : topics.filter((topic) => normalize(t(topic.title)).includes(needle) || normalize(t(topic.body)).includes(needle))

  const handleQuery = (next: string) => {
    setQuery(next)
    const nextNeedle = normalize(next.trim())
    if (nextNeedle === '') {
      setOpened(new Set([firstTopic]))
      return
    }
    const firstMatch = topics.find(
      (topic) => normalize(t(topic.title)).includes(nextNeedle) || normalize(t(topic.body)).includes(nextNeedle),
    )
    if (firstMatch !== undefined) setOpened(new Set([firstMatch.id]))
  }

  const toggleTopic = (id: string, open: boolean) => {
    setOpened((prev) => {
      const next = new Set(prev)
      if (open) next.add(id)
      else next.delete(id)
      return next
    })
  }

  return (
    <div className="relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16">
      <div className="relative mx-auto w-full max-w-312 md:px-6 md:pt-4">
        <section
          data-part="band"
          className="dark scheme-stage overflow-x-clip rounded-b-4xl bg-stage px-4 pt-4 pb-8 text-foreground shadow-paper-lift md:rounded-4xl md:px-10 md:pt-8 md:pb-14"
        >
          <div className="flex max-w-3xl flex-col gap-2">
            <h1 data-part="h1" aria-label={t('help.title')} className="text-balance type-display text-foreground">
              {glueLastWord(t('help.title'))}
            </h1>
            <p className="text-pretty text-muted-foreground type-lead">{t('help.intro')}</p>
          </div>
        </section>
        <div className="relative mx-4 -mt-6 rounded-4xl border border-border bg-surface-raised p-4 shadow-popover-elevated md:mx-10 md:-mt-10 md:p-5">
          <div role="search" className="w-full">
            <label htmlFor={searchId} className="sr-only type-meta">
              {t('help.search.label')}
            </label>
            <InputGroup size="compact">
              <InputGroupAddon align="inline-start">
                <SearchIcon aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                id={searchId}
                type="text"
                enterKeyHint="search"
                value={query}
                onChange={(event) => handleQuery(event.target.value)}
                placeholder={t('help.search.placeholder')}
              />
              {query === '' ? null : (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-sm" aria-label={t('common.table.clearSearch')} onClick={() => handleQuery('')}>
                    <XIcon aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </div>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-312 grid-cols-1 gap-6 px-4 pt-6 md:px-6 md:pt-8 lg:grid-cols-12 lg:items-start">
        <div className="flex min-w-0 flex-col lg:col-span-8">
          {filtered.length === 0 ? (
            <div className="rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest">
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>{t('help.search.empty')}</EmptyTitle>
                  <EmptyDescription>{t('help.search.emptyBody')}</EmptyDescription>
                </EmptyHeader>
                <Button variant="outline" size="sm" onClick={() => handleQuery('')}>
                  {t('help.search.clear')}
                </Button>
              </Empty>
            </div>
          ) : (
            <section aria-labelledby="help-topics" className="flex flex-col">
              <SettingsGroupLabel id="help-topics" data-part="sgl" className="mt-0 mb-3">
                {t('help.topics')}
              </SettingsGroupLabel>
              <SettingsGroup data-part="settings-group" className="rounded-4xl bg-surface-raised shadow-card-rest">
                {filtered.map((topic, index) => (
                  <SettingsRowItem key={topic.id} className="flex-col">
                    <Collapsible open={opened.has(topic.id)} onOpenChange={(open) => toggleTopic(topic.id, open)} className="flex w-full flex-col">
                      <CollapsibleTrigger render={<Button variant="row" size="row" data-part={`settings-group/${index === 0 ? 'row' : `row-${index + 1}`}`} className="group/help" />}>
                        <SettingsRowIcon icon={helpTopicIcon(topic.id)} tone={index < 3 ? 'vocab' : 'gray'} />
                        <SettingsRowText title={t(topic.title)} />
                        <ChevronDownIcon aria-hidden="true" className="size-5 shrink-0 text-link motion-safe:transition-transform group-data-panel-open/help:rotate-180" />
                      </CollapsibleTrigger>
                      <CollapsibleContent className="flex flex-col gap-3 px-4 pb-5 md:pr-5 md:pl-20">
                        {t(topic.body)
                          .split('\n')
                          .filter((line) => line.trim() !== '')
                          .map((line) => (
                            <p key={line} className="max-w-2xl type-body text-foreground">
                              {line}
                            </p>
                          ))}
                      </CollapsibleContent>
                    </Collapsible>
                  </SettingsRowItem>
                ))}
              </SettingsGroup>
            </section>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          {chatEnabled ? (
            <section data-part="panel" aria-labelledby="help-more" className="flex flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6">
              <div className="flex flex-col gap-1">
                <h2 id="help-more" className="type-item text-foreground">
                  {t('help.more.title')}
                </h2>
                <p className="type-meta text-pretty text-muted-foreground">{t('help.more.body')}</p>
              </div>
              <AppLink to="/help/chat" className={buttonVariants({ size: 'lg', className: 'w-fit' })}>
                <MessageCircleIcon data-icon="inline-start" aria-hidden="true" />
                {t('help.more.chat')}
              </AppLink>
            </section>
          ) : (
            <section aria-labelledby="help-offline" className="flex flex-col gap-3 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6">
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <WifiOffIcon className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <h2 id="help-offline" className="type-item text-foreground">
                    {t('help.offlineCard.title')}
                  </h2>
                  <p className="type-meta text-pretty text-muted-foreground">{t('help.offlineCard.body')}</p>
                </div>
              </div>
            </section>
          )}

          <section aria-labelledby="help-shortcuts" className="flex flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6">
            <div className="flex flex-col gap-1">
              <h2 id="help-shortcuts" className="type-item text-foreground">
                {t('help.shortcuts.title')}
              </h2>
              <p className="type-meta text-pretty text-muted-foreground">{t('help.shortcuts.body')}</p>
            </div>
            <ul className="flex flex-col divide-y divide-border">
              {RELATED_SETTINGS.map((item) => (
                <li key={item.group}>
                  <AppLink
                    to="/settings/$group"
                    params={{ group: item.group }}
                    className="flex min-h-11 items-center justify-between gap-3 py-2 type-label text-foreground motion-safe:transition-colors hover:text-link"
                  >
                    <span>{t(item.label)}</span>
                    <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-link" />
                  </AppLink>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
