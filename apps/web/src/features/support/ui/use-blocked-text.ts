import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'

export function useBlockedText() {
  const t = useT()
  const { formatDate } = useIntl()
  return (until: string) => (until === 'infinity' || Number.isNaN(Date.parse(until)) ? t('support.admin.blockedForGood') : t('support.admin.blockedUntil', { until: formatDate(until, { day: 'numeric', month: 'numeric', year: 'numeric' }) }))
}

