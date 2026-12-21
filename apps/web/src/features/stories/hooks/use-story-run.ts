import { useContentRun } from '@/features/content'
import { errorCode } from '@/shared/errors/error-code'
import { useT } from '@/shared/hooks/use-t'

const FAILURE_KEYS = {
  '42501': 'admin.stories.error.permission',
  '23514': 'admin.stories.error.rule',
  '23503': 'admin.stories.error.reference',
  '22023': 'admin.stories.error.missing',
} as const

export function useStoryRun(onDone: () => void) {
  const t = useT()
  return useContentRun(onDone, (error) => {
    const code = errorCode(error)
    const key = code !== null && code in FAILURE_KEYS ? FAILURE_KEYS[code as keyof typeof FAILURE_KEYS] : 'admin.stories.error.generic'
    return t(key)
  })
}
