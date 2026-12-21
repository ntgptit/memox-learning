import { ArrowLeftIcon, EllipsisIcon, EyeOffIcon, RotateCcwIcon, SendIcon, MessageSquareTextIcon } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
    <li className={cn('flex min-w-0 flex-col', mine ? 'items-end' : 'items-start')}>
      <Bubble own={mine}>{entry.text}</Bubble>
      <span className="flex max-w-full flex-wrap items-center gap-2 type-meta text-muted-foreground tabular-nums wrap-anywhere">
        <span>{mine && entry.senderName !== null ? `${entry.senderName} · ${time}` : time}</span>
        {entry.hidden ? <span>{t('support.admin.hiddenReason', { reason: entry.hiddenReason ?? '—' })}</span> : null}
        {entry.hidden ? null : (
          <Button variant="ghost" size="icon-sm" aria-label={`${t('support.admin.hide')}: ${time}`} onClick={() => onHide(entry.id)}>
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
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim() === '' || !online || sending) return
    const sentBody = text
    void onReply(sentBody).then((sent) => {
      if (sent) setText((current) => (current === sentBody ? '' : current))
    })
  }
  return (
    <form data-part="composer" onSubmit={submit} className="flex flex-col gap-2 border-t border-border p-3 md:p-4">
      <InputGroup>
        <InputGroupTextarea
          aria-label={label}
          rows={2}
          className="min-h-14 max-h-32"
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder={t('support.admin.reply.placeholder')}
          value={text}
          onChange={(event) => setText(event.target.value)}
          disabled={!online}
        />
        <InputGroupAddon align="block-end" className="justify-between gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t('support.admin.templates.label')}
                  title={t('support.admin.templates.label')}
                  disabled={!online || sending}
                />
              }
            >
              <MessageSquareTextIcon data-icon="inline-start" aria-hidden="true" />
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
          <Button type="submit" className="self-end" disabled={!online || sending || text.trim() === ''}>
            {sending ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" aria-hidden="true" />}
            {replyState === 'failed' ? t('support.retry') : t('support.composer.send')}
          </Button>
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
  return (
    <section aria-label={person?.name ?? t('support.admin.title')} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex min-w-0 items-center gap-2 border-b border-border px-3 py-3 md:px-5">
        <AppLink to="/admin/support" aria-label={t('support.admin.back')} className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'lg:hidden' })}>
          <ArrowLeftIcon aria-hidden="true" />
        </AppLink>
        {person === null ? null : (
          <>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h2 data-free-name="" className="truncate type-heading text-foreground">
                {person.name}
              </h2>
              <p className="truncate type-meta text-muted-foreground">{person.email}</p>
              {conversationStatus === 'closed' || blockedUntil !== null ? (
                <span className="flex flex-wrap gap-1.5">
                  {conversationStatus === 'closed' ? <Badge variant="secondary">{t('support.status.closed')}</Badge> : null}
                  {blockedUntil === null ? null : <Badge variant="outline">{blockedText(blockedUntil)}</Badge>}
                </span>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {props.headerAction}
              {status === 'new' ? null : (
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="quiet" size="icon" aria-label={t('support.admin.more')} />}>
                    <EllipsisIcon aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-72">
                    <DropdownMenuGroup>
                      <DropdownMenuItem disabled={!online} onClick={props.onToggleClosed}>
                        {t(conversationStatus === 'closed' ? 'support.admin.reopen' : 'support.admin.close')}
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
