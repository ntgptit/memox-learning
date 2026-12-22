import { MessagesSquareIcon, PanelRightOpenIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AdminPageShell } from '@/shared/ui'

import type { SupportUserContext } from '../hooks/use-support-user-context'

import { SupportConversationPane, type SupportConversationPaneProps } from './support-admin-conversation'
import { SupportInboxPane, type SupportInboxPaneProps } from './support-admin-inbox'
import { SupportUserContextPane } from './support-user-context-pane'

export interface SupportAdminViewProps {
  inbox: SupportInboxPaneProps
  open: boolean
  userId: string | null
  userContext: SupportUserContext
  conversation: Omit<SupportConversationPaneProps, 'headerAction'>
}

export function SupportAdminView({ inbox, open, userId, userContext, conversation }: SupportAdminViewProps) {
  const t = useT()
  const [contextSheetOpen, setContextSheetOpen] = useState(false)

  const contextTrigger =
    userId === null ? null : (
      <Button type="button" variant="quiet" size="icon" aria-label={t('support.admin.context.open')} className="xl:hidden" onClick={() => setContextSheetOpen(true)}>
        <PanelRightOpenIcon data-icon="inline-start" aria-hidden="true" />
      </Button>
    )

  return (
    <AdminPageShell measure="workbench" density="compact" className="h-admin-workbench flex-none overflow-hidden max-md:pb-1">
      <h1 className="sr-only type-title">{t('support.admin.title')}</h1>
      <div className={cn('grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-1 lg:grid-cols-support-split', open && userId !== null && 'xl:grid-cols-support-workbench')}>
        <div className={cn('@container min-h-0 min-w-0 overflow-hidden border-border bg-surface-raised lg:border-r', open && 'max-lg:hidden')}>
          <SupportInboxPane {...inbox} />
        </div>

        <div className={cn('@container flex min-h-0 min-w-0 flex-col bg-surface-raised', !open && 'max-lg:hidden')}>
          {open ? (
            <SupportConversationPane key={userId} {...conversation} headerAction={contextTrigger} />
          ) : (
            <div className="flex flex-1 items-center justify-center bg-surface-tint p-8">
              <Empty className="p-0 text-wrap md:p-0">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <MessagesSquareIcon aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>{t('support.admin.none.title')}</EmptyTitle>
                  <EmptyDescription>{t('support.admin.none.body')}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          )}
        </div>

        {open && userId !== null ? (
          <aside aria-label={t('support.admin.context.title')} className="@container hidden min-h-0 min-w-0 flex-col overflow-y-auto border-l border-border bg-surface-raised xl:flex">
            <SupportUserContextPane userId={open ? userId : null} context={userContext} />
          </aside>
        ) : null}
      </div>

      <Sheet open={contextSheetOpen && open && userId !== null} onOpenChange={setContextSheetOpen}>
        <SheetContent side="right" closeLabel={t('common.close')}>
          <SheetHeader>
            <SheetTitle>{t('support.admin.context.title')}</SheetTitle>
          </SheetHeader>
          <SheetBody className="min-h-0 flex-1 overflow-y-auto p-0">
            <SupportUserContextPane userId={open ? userId : null} context={userContext} />
          </SheetBody>
        </SheetContent>
      </Sheet>
    </AdminPageShell>
  )
}
