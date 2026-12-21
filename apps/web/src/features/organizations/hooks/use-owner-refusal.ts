import { useT } from '@/shared/hooks/use-t'

import { errorCode } from '@/shared/errors/error-code'

export function useOwnerRefusal() {
  const t = useT()
  return (error: unknown): { field: 'email'; message: string } | { message: string } => {
    const code = errorCode(error)
    if (code === '22023') return { field: 'email', message: t('admin.orgs.noAccount') }
    return { message: t(code === '42501' ? 'admin.users.failed.forbidden' : 'admin.users.failed') }
  }
}
