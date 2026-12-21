import { useNavigate } from '@tanstack/react-router'

import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { SITE_HOME, type DefaultSite } from '../domain/default-site'

import { useDefaultSite } from './use-default-site'
import { useAdminAccess } from './use-is-admin'

const log = createLogger('admin-site')

export function useAdminLink() {
  const t = useT()
  const toast = useToast()
  const navigate = useNavigate()
  const isAdmin = useAdminAccess() === 'granted'
  const { site, save } = useDefaultSite()
  const chooseSite = (next: DefaultSite) => {
    save(next).catch((error: unknown) => {
      log.warn('saving the default site failed', error)
      toast.add({ title: t('admin.site.saveFailed'), type: 'error', priority: 'high' })
    })
  }
  return { isAdmin, site, chooseSite, openAdmin: () => void navigate({ to: SITE_HOME.admin }) }
}
