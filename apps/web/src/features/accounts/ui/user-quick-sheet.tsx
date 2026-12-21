import { ArrowUpRightIcon, ChevronLeftIcon, ChevronRightIcon, ScrollTextIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button, buttonVariants } from '@/components/ui/button'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useT } from '@/shared/hooks/use-t'
import { useTableRowNavigation } from '@/shared/hooks/use-table-row-navigation'
import { ActionGroup, AppLink, DataTableRowFacts } from '@/shared/ui'

import type { AdminUserRow } from '../data/user-admin'

import { AccountRoles, AccountStatusBadge } from './account-badges'

export interface UserQuickSheetProps {
  rows: readonly AdminUserRow[]
  selectedId: string | null
  onSelect: (row: AdminUserRow | null) => void
  roleNames: ReadonlyMap<string, string>
}

export function UserQuickSheet({ rows, selectedId, onSelect, roleNames }: UserQuickSheetProps) {
  const t = useT()
  const { formatDate, formatNumber } = useIntl()
  const nav = useTableRowNavigation({
    rows,
    selectedId,
    getId: (row) => row.id,
    onSelect: (row) => onSelect(row),
    keyboard: selectedId !== null,
  })
  const user = nav.current

  const formatDay = (iso: string) => formatDate(iso, { day: 'numeric', month: 'numeric', year: 'numeric' })

  return (
    <Sheet open={user !== null} onOpenChange={(open) => !open && onSelect(null)}>
      <SheetContent side="right" closeLabel={t('common.close')} className="w-full sm:max-w-120">
        {user === null ? null : (
          <>
            <SheetHeader>
              <div className="flex items-center gap-1.5 pb-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={!nav.hasPrev}
                  onClick={nav.goPrev}
                  aria-label={t('admin.users.quickPrev')}
                >
                  <ChevronLeftIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={!nav.hasNext}
                  onClick={nav.goNext}
                  aria-label={t('admin.users.quickNext')}
                >
                  <ChevronRightIcon aria-hidden="true" />
                </Button>
                <span className="type-meta text-muted-foreground tabular-nums">
                  {`${formatNumber(nav.position)} / ${formatNumber(nav.total)}`}
                </span>
              </div>
              <SheetTitle data-free-name="">{user.displayName ?? user.email}</SheetTitle>
              <SheetDescription>{user.email}</SheetDescription>
            </SheetHeader>

            <SheetBody className="overflow-y-auto">
              <DataTableRowFacts
                items={[
                  {
                    label: t('admin.users.statusFilter'),
                    value:
                      user.status === 'active' ? (
                        <span className="text-foreground">{t('admin.users.statuses.active')}</span>
                      ) : (
                        <AccountStatusBadge status={user.status} />
                      ),
                  },
                  {
                    label: t('admin.users.roleFilter'),
                    value:
                      user.roles.length === 0 && !user.isSuperAdmin ? (
                        <span className="text-muted-foreground">{t('admin.users.noRoles')}</span>
                      ) : (
                        <AccountRoles roles={user.roles} isSuperAdmin={user.isSuperAdmin} names={roleNames} />
                      ),
                  },
                  { label: t('admin.users.createdAt'), value: <span className="tabular-nums">{formatDay(user.createdAt)}</span> },
                  {
                    label: t('admin.users.lastSignInLabel'),
                    value: (
                      <span className="tabular-nums">
                        {user.lastSignInAt === null ? t('admin.users.neverSignedIn') : formatDay(user.lastSignInAt)}
                      </span>
                    ),
                  },
                ]}
              />
            </SheetBody>

            <SheetFooter>
              <ActionGroup className="w-full justify-end">
                <AppLink
                  to="/admin/logs"
                  search={{ owner: user.id }}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  <ScrollTextIcon data-icon="inline-start" aria-hidden="true" />
                  {t('admin.users.openDeviceLogs')}
                </AppLink>
                <AppLink
                  to="/admin/users/$userId"
                  params={{ userId: user.id }}
                  className={buttonVariants({ variant: 'default', size: 'sm' })}
                >
                  {t('admin.users.openDetail')}
                  <ArrowUpRightIcon data-icon="inline-end" aria-hidden="true" />
                </AppLink>
              </ActionGroup>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
