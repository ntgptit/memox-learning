import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import type { RouteTarget } from '@/shared/hooks/use-href'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION, type EmptyStateWithIllustration } from '@/shared/ui'

import { SessionBentoCard } from './session-blocks'

export type SessionStateLink = RouteTarget & { label: string }

export type SessionStateAction = SessionStateLink | { label: string; onClick: () => void }

export function SessionLoading() {
  const t = useT()
  return (
    <SessionBentoCard className="w-full max-w-155 p-6 md:p-8">
      <div role="status" aria-busy="true" aria-label={t('common.loading')} className="flex w-full flex-col items-center gap-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-90 w-full md:h-100" />
        <Skeleton className="h-12 w-56" />
      </div>
    </SessionBentoCard>
  )
}

export function SessionEmpty({ title, body, emptyState, action }: { title: string; body: string; emptyState?: EmptyStateWithIllustration; action: SessionStateAction }) {
  const illustrationKey = emptyState === undefined ? undefined : EMPTY_STATE_ILLUSTRATION[emptyState]
  return (
    <SessionBentoCard className="w-full max-w-155 px-2 py-6 md:p-10">
      <Empty className="w-full px-0 py-4 md:p-4">
        <EmptyHeader>
          {illustrationKey === undefined ? null : (
            <EmptyMedia>
              <CoverIllustration illustrationKey={illustrationKey} seed={emptyState ?? 'session'} className="w-35" />
            </EmptyMedia>
          )}
          <EmptyTitle>{title}</EmptyTitle>
          <EmptyDescription>{body}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {'onClick' in action ? (
            <Button size="lg" onClick={action.onClick}>
              {action.label}
            </Button>
          ) : (
            <AppLink to={action.to} params={action.params} search={action.search} className={buttonVariants({ size: 'lg' })}>
              {action.label}
            </AppLink>
          )}
        </EmptyContent>
      </Empty>
    </SessionBentoCard>
  )
}

export function SessionError({ title, body, action }: { title?: string; body: string; action?: SessionStateLink }) {
  return (
    <div className="flex w-full max-w-155 flex-col items-center gap-5">
      <Alert variant="destructive">
        {title === undefined ? null : <AlertTitle>{title}</AlertTitle>}
        <AlertDescription>{body}</AlertDescription>
      </Alert>
      {action === undefined ? null : (
        <AppLink to={action.to} params={action.params} search={action.search} className={buttonVariants({ variant: 'outline' })}>
          {action.label}
        </AppLink>
      )}
    </div>
  )
}
