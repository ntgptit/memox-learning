import { Badge } from '@/components/ui/badge'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'

import { isNamedRole, type AccountStatus } from '../domain/user-filter'

const ACCOUNT_STATUS_LABEL: Readonly<Record<AccountStatus, MessageId>> = {
  active: 'admin.users.statuses.active',
  unconfirmed: 'admin.users.statuses.unconfirmed',
  deactivated: 'admin.users.statuses.deactivated',
}

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const t = useT()
  if (status === 'active') return null
  return <Badge variant={status === 'deactivated' ? 'destructive' : 'secondary'}>{t(ACCOUNT_STATUS_LABEL[status])}</Badge>
}

export function AccountRoles({ roles, isSuperAdmin, names }: { roles: readonly string[]; isSuperAdmin: boolean; names: ReadonlyMap<string, string> }) {
  const t = useT()
  const all = isSuperAdmin ? ['super_admin', ...roles.filter((role) => role !== 'super_admin')] : roles
  if (all.length === 0) return null
  return (
    <span className="flex flex-wrap gap-1.5 large-type:gap-1">
      {all.map((role) => (
        <Badge key={role} variant={role === 'super_admin' ? 'accent' : 'secondary'} className="large-type:px-2">
          {isNamedRole(role) ? t(`admin.users.roles.${role}`) : (names.get(role) ?? role)}
        </Badge>
      ))}
    </span>
  )
}
