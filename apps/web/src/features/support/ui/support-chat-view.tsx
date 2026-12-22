import { ChevronLeftIcon, ChevronRightIcon, RefreshCwIcon, SendHorizontalIcon, UserRoundIcon, Volume2Icon } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Alert, AlertAction, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION } from '@/shared/ui'

import { MessageHistory, SupportThread, type ThreadItem } from './support-thread'

export interface SupportChatViewProps {
  status: 'loading' | 'ready' | 'error'
  items: readonly ThreadItem[]
  hasOlder: boolean
  draft: string
  maxLength: number
  canSend: boolean
  lockedReason: string | null
  pushOffer: { failed: boolean; onEnable: () => void } | null
  onLoadOlder: () => void
  onDraft: (text: string) => void
  onSend: () => void
  onRetry: (id: string) => void
  onDiscard: (id: string) => void
}

const QUICK_PROMPTS = [
  { id: 'support.quick.sync', icon: RefreshCwIcon },
  { id: 'support.quick.audio', icon: Volume2Icon },
  { id: 'support.quick.account', icon: UserRoundIcon },
] as const

export function SupportChatView(props: SupportChatViewProps) {
  const t = useT()
  const count = props.items.length
  const showRemaining = props.draft.length >= props.maxLength * 0.8

  let thread
  if (props.status === 'loading') {
    thread = (
      <div role="status" aria-busy="true" aria-label={t('support.loading')} className="flex flex-col gap-3">
        <span className="sr-only type-meta">{t('support.loading')}</span>
        <Skeleton className="h-12 w-3/5" />
        <Skeleton className="h-12 w-3/5 self-end" />
      </div>
    )
  } else if (props.status === 'error') {
    thread = (
      <Alert variant="destructive">
        <AlertTitle>{t('support.error')}</AlertTitle>
      </Alert>
    )
  } else if (count === 0) {
    thread = (
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5">
        <Empty className="py-0 md:p-0">
          <EmptyHeader>
            <EmptyMedia>
              <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-SUPPORT-CHAT-EMPTY']} seed="ST-C-SUPPORT-CHAT-EMPTY" className="size-20 md:size-28" />
            </EmptyMedia>
            <EmptyTitle>{t('support.empty.title')}</EmptyTitle>
            <EmptyDescription>{t('support.empty.body')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
        {props.lockedReason === null ? (
          <div role="group" aria-label={t('support.quick.label')} className="w-full divide-y divide-border overflow-hidden rounded-box border border-border bg-surface-raised">
            {QUICK_PROMPTS.map(({ id, icon: Icon }) => {
              const promptText = t(id)
              return (
                <Button key={id} variant="row" size="row" onClick={() => props.onDraft(promptText)}>
                  <Icon aria-hidden="true" data-icon="inline-start" />
                  <span className="flex-1 text-balance">{promptText}</span>
                  <ChevronRightIcon aria-hidden="true" data-icon="inline-end" />
                </Button>
              )
            })}
          </div>
        ) : null}
      </div>
    )
  } else {
    thread = (
      <>
        {props.hasOlder ? (
          <Button variant="ghost" size="sm" className="self-center" onClick={props.onLoadOlder}>
            {t('support.thread.older')}
          </Button>
        ) : null}
        <SupportThread items={props.items} onRetry={props.onRetry} onDiscard={props.onDiscard} />
      </>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-tint md:px-6 md:py-5">
      <div
        data-fill-page=""
        className="mx-auto flex min-h-0 w-full max-w-200 flex-1 flex-col overflow-hidden bg-surface-raised md:rounded-4xl md:border md:border-border md:shadow-card-rest"
      >
        <header data-part="head" className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 md:px-6 md:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar size="lg" aria-hidden="true">
              <AvatarFallback>{t('support.chat.initial')}</AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col">
              <h1 aria-label={t('support.chat.title')} className="truncate type-heading text-foreground">
                {glueLastWord(t('support.chat.title'))}
              </h1>
              <p className="type-meta text-muted-foreground">{t('support.aside.hours')}</p>
            </div>
          </div>
          <AppLink
            to="/help"
            data-part="more"
            className="hidden min-h-11 shrink-0 items-center gap-1 rounded-lg text-muted-foreground type-label motion-safe:transition-colors hover:text-foreground md:inline-flex"
          >
            <ChevronLeftIcon aria-hidden="true" className="size-4" />
            {t('help.title')}
          </AppLink>
        </header>
        {props.pushOffer === null ? null : (
          <div className="px-4 pt-3 md:px-6 md:pt-4">
            <Alert>
              <AlertTitle>{t(props.pushOffer.failed ? 'support.push.failed' : 'support.push.offer')}</AlertTitle>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={props.pushOffer.onEnable}>
                  {t('support.push.enable')}
                </Button>
              </AlertAction>
            </Alert>
          </div>
        )}
        <MessageHistory latest={props.items.at(-1)?.id} center={count === 0}>
          {thread}
        </MessageHistory>
        <form
          data-part="composer"
          className="@container flex min-w-0 flex-col gap-2 border-t border-border bg-surface-raised px-4 py-3 md:px-6 md:py-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (props.canSend) props.onSend()
          }}
        >
          <InputGroup>
            <InputGroupTextarea
              aria-label={t('support.composer.label')}
              placeholder={t('support.composer.placeholder')}
              autoComplete="off"
              rows={1}
              className="min-h-12 max-h-32 py-3 md:min-h-12"
              enterKeyHint="send"
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
                event.preventDefault()
                if (props.canSend) event.currentTarget.form?.requestSubmit()
              }}
              maxLength={props.maxLength}
              value={props.draft}
              onChange={(event) => props.onDraft(event.target.value)}
            />
            <InputGroupAddon align="inline-end" className="self-end py-0.5 pr-1.5">
              <InputGroupButton type="submit" variant="default" size="icon-sm" aria-label={t('support.composer.send')} disabled={!props.canSend}>
                <SendHorizontalIcon aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          {showRemaining ? (
            <p className="text-right type-meta text-muted-foreground tabular-nums">{t('common.charactersLeft', { count: Math.max(0, props.maxLength - props.draft.length) })}</p>
          ) : null}
          {props.lockedReason === null ? null : (
            <p role="status" className="type-meta text-muted-foreground">
              {props.lockedReason}
            </p>
          )}
          <div aria-hidden="true" className="-mt-2 pb-safe" />
        </form>
      </div>
    </div>
  )
}
