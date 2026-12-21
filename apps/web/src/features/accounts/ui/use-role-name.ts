import { useT } from '@/shared/hooks/use-t'

import type { AdminRole } from '../data/role-admin'

export function useRoleName() {
  const t = useT()
  return (role: AdminRole | undefined, code: string) => (code === 'super_admin' || code === 'admin' || code === 'editor' || code === 'teacher' ? t(`admin.users.roles.${code}`) : (role?.name ?? code))
}

