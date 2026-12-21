import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'

import { authErrorMessageId } from '../domain/auth-forms'
import { AuthUnavailableError } from './use-auth-action'

export function useAuthErrorText(error: unknown): string | null {
  const t = useT()
  if (error === null || error === undefined) return null
  if (error instanceof AuthUnavailableError) return t('auth.error.unavailable')
  return t(authErrorMessageId(error) as MessageId)
}

export function useFieldErrorText(): (message: string | undefined) => string | undefined {
  const t = useT()
  return (message) => (message === undefined ? undefined : t(message as MessageId))
}
