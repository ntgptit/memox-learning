import type { useT } from '@/shared/hooks/use-t'

import { deviceKindOf } from './client-log-filter'

const OTHER = 'Other'

export function deviceLabel(t: ReturnType<typeof useT>, key: string): string {
  const kind = deviceKindOf(key)
  const name = (value: string) => (value === OTHER ? t('admin.logs.otherDevice') : value)
  const mode = kind.installedApp ? t('admin.logs.installedApp') : kind.browser === null ? t('admin.logs.browser') : name(kind.browser)
  return kind.os === null ? mode : t('admin.logs.deviceKind', { os: name(kind.os), mode })
}
