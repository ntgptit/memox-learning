import { ArrowLeftIcon, CheckCircle2Icon, EllipsisIcon, EyeOffIcon, MessageSquareTextIcon, RotateCcwIcon, SendIcon } from 'lucide-react'
import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupTextarea } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import { MAX_MESSAGE_LENGTH } from '../domain/support-chat'
import type { AgentEntry, ConversationStatus } from '../domain/support-admin'

import { Bubble, MessageHistory } from './support-thread'
import { useBlockedText } from './use-blocked-text'

export interface SupportConversationPaneProps {
  status: 'loading' | 'ready' | 'error' | 'new'
  person: { name: string; email: string; userId: string } | null
  conversationStatus: ConversationStatus | null
  blockedUntil: string | null
  entries: readonly AgentEntry[]
  online: boolean
  canReply: boolean
  replyState: 'idle' | 'sending' | 'failed'
  onReply: (body: string) => Promise<boolean>
  onRetry: () => void
  onToggleClosed: () => void
  onBlock: () => void
  onUnblock: () => void
  onHide: (messageId: string) => void
  headerAction?: ReactNode
  dialogs: ReactNode
}

const QUICK_TEMPLATES: readonly { id: string; title: MessageId; body: MessageId }[] = [
  { id: 'sync', title: 'support.admin.templates.sync.title', body: 'support.admin.templates.sync.body' },
  { id: 'received', title: 'support.admin.templates.received.title', body: 'support.admin.templates.received.body' },
  { id: 'resolved', title: 'support.admin.templates.resolved.title', body: 'support.admin.templates.resolved.body' },
]

const SYSTEM_EVENTS = ['received', 'closed', 'reopened', 'auto_closed'] as const

function Entry({ entry, onHide }: { entry: AgentEntry; onHide: (id: string) => void }) {
  const t = useT()
  const { formatDate } = useIntl()
  const time = formatDate(entry.at, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' })
  if (entry.kind === 'system') {
    const known = SYSTEM_EVENTS.find((event) => event === entry.event)
    const key: MessageId = entry.event === 'received' ? 'support.admin.systemReceived' : known === undefined ? 'support.system.unknown' : `support.system.${known}`
    return (
      <li className="flex w-full justify-center py-1">
        <span className="rounded-full bg-chip px-3 py-1 text-center type-meta text-muted-foreground tabular-nums">{`${t(key)} · ${time}`}</span>
      </li>
    )
  }
  const mine = entry.kind === 'agent'
  return (
    <li className={cn('group/msg flex min-w-0 flex-col gap-1', mine ? 'items-end' : 'items-start')}>
      <Bubble own={mine}>{entry.text}</Bubble>
      <span className="flex max-w-full flex-wrap items-center gap-1.5 type-meta text-muted-foreground tabular-nums wrap-anywhere">
        <span>{mine && entry.senderName !== null ? `${entry.senderName} · ${time}` : time}</span>
        {entry.hidden ? <span>{t('support.admin.hiddenReason', { reason: entry.hiddenReason ?? '—' })}</span> : null}
        {entry.hidden ? null : (
          <Button
            variant="quiet"
            size="icon-sm"
            aria-label={`${t('support.admin.hide')}: ${time}`}
            className="md:opacity-0 md:group-hover/msg:opacity-100 md:focus-visible:opacity-100 motion-safe:transition-opacity"
            onClick={() => onHide(entry.id)}
          >
            <EyeOffIcon aria-hidden="true" />
          </Button>
        )}
      </span>
    </li>
  )
}

function Composer({
  online,
  replyState,
  onReply,
  label,
}: {
  online: boolean
  replyState: SupportConversationPaneProps['replyState']
  onReply: (body: string) => Promise<boolean>
  label: string
}) {
  const t = useT()
  const [text, setText] = useState('')
  const sending = replyState === 'sending'
  const send = () => {
    if (text.trim() === '' || !online || sending) return
    const sentBody = text
    void onReply(sentBody).then((sent) => {
      if (sent) setText((current) => (current === sentBody ? '' : current))
    })
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    send()
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      send()
    }
  }
  return (
    <form data-part="composer" onSubmit={submit} className="flex flex-col gap-2 border-t border-border bg-background p-3 md:p-4">
      <InputGroup>
        <InputGroupTextarea
          aria-label={label}
          rows={2}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder={t('support.admin.reply.placeholder')}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!online}
        />
        <InputGroupAddon align="block-end" className="justify-between gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={t('support.admin.templates.label')}
                  disabled={!online || sending}
                />
              }
            >
              <MessageSquareTextIcon data-icon="inline-start" aria-hidden="true" />
              <span className="max-sm:sr-only">{t('support.admin.templates.short')}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuGroup>
                {QUICK_TEMPLATES.map((template) => (
                  <DropdownMenuItem
                    key={template.id}
                    disabled={!online || sending}
                    onClick={() => {
                      const snippet = t(template.body)
                      setText((current) => {
                        const next = current.trim() === '' ? snippet : `${current.trimEnd()}\n${snippet}`
                        return next.slice(0, MAX_MESSAGE_LENGTH)
                      })
                    }}
                  >
                    {t(template.title)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="flex items-center gap-3">
            <span className="hidden type-meta text-muted-foreground sm:inline">{t('support.admin.reply.shortcut')}</span>
            <Button type="submit" size="sm" disabled={!online || sending || text.trim() === ''}>
              {sending ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" aria-hidden="true" />}
              {replyState === 'failed' ? t('support.retry') : t('support.composer.send')}
            </Button>
          </div>
        </InputGroupAddon>
      </InputGroup>
      {!online || replyState === 'failed' ? (
        <p role="status" className="type-meta text-muted-foreground">
          {t(!online ? 'support.admin.reply.offline' : 'support.failure.network')}
        </p>
      ) : null}
    </form>
  )
}

export function SupportConversationPane(props: SupportConversationPaneProps) {
  const t = useT()
  const blockedText = useBlockedText()
  const { status, person, conversationStatus, blockedUntil, entries, online, replyState, onReply, onRetry } = props
  const closed = conversationStatus === 'closed'
  return (
    <section aria-label={person?.name ?? t('support.admin.title')} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex min-w-0 items-center gap-2.5 border-b border-border bg-background px-3 py-2.5 md:px-5">
        <AppLink to="/admin/support" aria-label={t('support.admin.back')} className={buttonVariants({ variant: 'quiet', size: 'icon-sm', className: 'lg:hidden' })}>
          <ArrowLeftIcon aria-hidden="true" />
        </AppLink>
        {person === null ? null : (
          <>
            <Avatar aria-hidden="true" className="hidden shrink-0 sm:inline-flex">
              <AvatarFallback>{Array.from(person.name)[0]?.toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h2 data-free-name="" className="truncate type-item text-foreground">
                  {person.name}
                </h2>
                {closed ? <Badge variant="secondary">{t('support.status.closed')}</Badge> : null}
                {conversationStatus === 'waiting_user' ? <Badge variant="secondary">{t('support.admin.status.waiting')}</Badge> : null}
                {blockedUntil === null ? null : <Badge variant="outline">{blockedText(blockedUntil)}</Badge>}
              </div>
              <p className="truncate type-meta text-muted-foreground">{person.email}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {status === 'new' ? null : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!online}
                  aria-label={t(closed ? 'support.admin.reopen' : 'support.admin.close')}
                  className="hidden sm:inline-flex"
                  onClick={props.onToggleClosed}
                >
                  {closed ? <RotateCcwIcon data-icon="inline-start" aria-hidden="true" /> : <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />}
                  {t(closed ? 'support.admin.reopen' : 'support.admin.close')}
                </Button>
              )}
              {props.headerAction}
              {status === 'new' ? null : (
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="quiet" size="icon-sm" aria-label={t('support.admin.more')} />}>
                    <EllipsisIcon aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-72">
                    <DropdownMenuGroup>
                      <DropdownMenuItem disabled={!online} onClick={props.onToggleClosed}>
                        {t(closed ? 'support.admin.reopen' : 'support.admin.close')}
                      </DropdownMenuItem>
                      <DropdownMenuItem render={<AppLink to="/admin/users/$userId" params={{ userId: person.userId }} />}>{t('support.admin.account')}</DropdownMenuItem>
                      {blockedUntil === null ? (
                        <DropdownMenuItem variant="destructive" disabled={!online} onClick={props.onBlock}>
                          {t('support.admin.block')}
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem disabled={!online} onClick={props.onUnblock}>
                          {t('support.admin.unblock')}
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </>
        )}
      </header>
      <MessageHistory latest={entries.at(-1)?.id} center={status !== 'ready'}>
        {status === 'loading' ? (
          <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-3">
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-12 w-1/2 self-end" />
          </div>
        ) : status === 'error' ? (
          <Alert variant="destructive">
            <AlertTitle>{t('support.error')}</AlertTitle>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={onRetry}>
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                {t('support.admin.retry')}
              </Button>
            </AlertAction>
          </Alert>
        ) : status === 'new' ? (
          <Alert>
            <AlertTitle>{t('support.admin.new.title')}</AlertTitle>
            <AlertDescription>{t('support.admin.new.body')}</AlertDescription>
          </Alert>
        ) : (
          <ol aria-label={t('support.thread.label')} className="flex flex-col gap-3">
            {entries.map((entry) => (
              <Entry key={entry.id} entry={entry} onHide={props.onHide} />
            ))}
          </ol>
        )}
      </MessageHistory>
      {status === 'loading' || status === 'error' || !props.canReply ? null : (
        <Composer online={online} replyState={replyState} onReply={onReply} label={t('support.admin.reply.label')} />
      )}
      {props.dialogs}
    </section>
  )
}
