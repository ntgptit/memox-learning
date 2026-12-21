import { useCallback } from 'react'
import { useIntl } from 'react-intl'

import type { MessageId } from '@/l10n/messages'

type MessageValues = Record<string, string | number>

export function useT(): (id: MessageId, values?: MessageValues) => string {
  const intl = useIntl()
  return useCallback((id, values) => intl.formatMessage({ id }, values), [intl])
}
