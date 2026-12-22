import { AlertCircleIcon, CheckCheckIcon } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ActionGroup } from '@/shared/ui'

export type ThreadItem =
  | { kind: 'time'; id: string; label: string }
  | { kind: 'own'; id: string; text: string; hidden: boolean; status: string | null; failed: boolean; failure: string | null }
  | { kind: 'team'; id: string; text: string | null; sender: string | null }
  | { kind: 'system'; id: string; text: string }

export function MessageHistory({ latest, children, center = false }: { latest?: string; children: ReactNode; center?: boolean }) {
  const t = useT()
  const viewport = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = viewport.current
    if (node && latest) node.scrollTop = node.scrollHeight
  }, [latest])
  return (
    <div
      ref={viewport}
      data-part="thread"
      tabIndex={0}
      role="region"
      aria-label={t('support.thread.label')}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-surface-tint p-4 md:p-6"
    >
      <div className={cn('mt-auto flex min-w-0 shrink-0 flex-col gap-4', center && 'mb-auto')}>{children}</div>
    </div>
  )
}

export function Bubble({ own, children }: { own: boolean; children: ReactNode }) {
  return (
    <p
      className={cn(
        'w-fit max-w-4/5 min-w-0 rounded-2xl px-4 py-3 type-body break-words whitespace-pre-wrap wrap-anywhere',
        own ? 'self-end rounded-br-sm bg-primary text-primary-foreground' : 'self-start rounded-bl-sm border border-border bg-surface-raised text-foreground',
      )}
    >
      {children}
    </p>
  )
}

export function SupportThread({ items, onRetry, onDiscard }: { items: readonly ThreadItem[]; onRetry: (id: string) => void; onDiscard: (id: string) => void }) {
  const t = useT()
  return (
    <ol aria-label={t('support.title')} className="flex min-w-0 flex-col gap-4">
      {items.map((item) => {
        switch (item.kind) {
          case 'time':
            return (
              <li key={item.id} className="my-2 self-center rounded-full bg-secondary px-3 py-1 text-center type-meta text-muted-foreground">
                {item.label}
              </li>
            )
          case 'system':
            return (
              <li key={item.id} className="text-center type-meta text-muted-foreground">
                {item.text}
              </li>
            )
          case 'team':
            return (
              <li key={item.id} className="flex min-w-0 flex-col gap-1">
                <span className="pl-4 type-meta text-muted-foreground wrap-anywhere">{item.sender ?? t('support.teamName')}</span>
                {item.text === null ? <p className="self-start type-meta text-muted-foreground italic">{t('support.hidden')}</p> : <Bubble own={false}>{item.text}</Bubble>}
              </li>
            )
          case 'own':
            return (
              <li key={item.id} className="flex min-w-0 flex-col items-end gap-1">
                <Bubble own>{item.text}</Bubble>
                {item.hidden ? <span className="type-meta text-muted-foreground">{t('support.hiddenOwn')}</span> : null}
                {item.status === null ? null : (
                  <span className={cn('inline-flex items-center gap-1 type-meta', item.failed ? 'text-destructive' : 'text-muted-foreground')}>
                    {item.failed ? <AlertCircleIcon aria-hidden="true" className="size-4 shrink-0" /> : <CheckCheckIcon aria-hidden="true" className="size-4 shrink-0 text-link" />}
                    <span>{item.status}</span>
                  </span>
                )}
                {item.failed ? (
                  <div className="flex min-w-0 flex-col items-end gap-1">
                    {item.failure === null ? null : <span className="text-right type-meta text-destructive">{item.failure}</span>}
                    <ActionGroup className="justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => onRetry(item.id)}>
                        {t('support.retry')}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => onDiscard(item.id)}>
                        {t('support.discard')}
                      </Button>
                    </ActionGroup>
                  </div>
                ) : null}
              </li>
            )
        }
      })}
    </ol>
  )
}
